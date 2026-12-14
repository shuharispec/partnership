#!/usr/bin/env python3
"""Cross-platform helper to manage Partnership's 4 isolated Docker Compose environments
and optional public HTTPS exposure via hybrid Cloudflare Tunnel.

Usage:
  python scripts/deploy/env_up.py dev --build              # Build local image & boot partnership-dev (:4201/:8081)
  python scripts/deploy/env_up.py dev --public             # Boot Dev + free public HTTPS Quick Tunnel (*.trycloudflare.com)
  python scripts/deploy/env_up.py prod --public            # Boot Prod + public HTTPS tunnel (enforces fail-fast secret checks)
  python scripts/deploy/env_up.py staging --pull --public  # Pull :staging & expose via public HTTPS
  python scripts/deploy/env_up.py all urls                 # List active local & public HTTPS URLs for all 4 environments
  python scripts/deploy/env_up.py all down                 # Stop all 4 environments (including any active tunnels)
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import time
from http.client import HTTPException
from pathlib import Path
from typing import Mapping
from urllib.error import URLError
from urllib.request import Request, urlopen


VALID_ENVS = ("dev", "staging", "preprod", "prod")
VALID_TARGETS = (*VALID_ENVS, "all")
VALID_ACTIONS = ("up", "down", "status", "health", "urls")

QUICK_TUNNEL_URL_RE = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com", re.IGNORECASE)

REQUIRED_SECURITY_HEADERS = (
    "x-content-type-options",
    "x-frame-options",
    "referrer-policy",
)

INSECURE_POSTGRES_PASSWORDS = frozenset(
    {
        "",
        "postgres",
        "postgres_dev_local",
        "postgres_staging_local",
        "postgres_preprod_local",
        "CHANGE_ME_BEFORE_PROD",
    }
)

INSECURE_JWT_KEYS = frozenset(
    {
        "",
        "dev-only-partnership-jwt-signing-key-min-32-chars!",
        "CHANGE_ME_BEFORE_PROD_MIN_32_CHARS!",
    }
)


def load_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, val = stripped.split("=", 1)
        values[key.strip()] = val.strip().strip('"').strip("'")
    return values


def resolve_env_file(repo_root: Path, env_name: str) -> Path:
    custom = repo_root / "deploy" / "env" / f"{env_name}.env"
    if custom.is_file():
        return custom
    example = repo_root / "deploy" / "env" / f"{env_name}.env.example"
    if example.is_file():
        return example
    raise FileNotFoundError(f"Environment file not found for '{env_name}' under deploy/env/")


def effective_var(key: str, env_vars: Mapping[str, str], proc_env: Mapping[str, str]) -> str:
    val = proc_env.get(key)
    if val is not None and val.strip():
        return val.strip()
    return env_vars.get(key, "").strip()


def validate_prod_public_secrets(
    env_vars: Mapping[str, str],
    proc_env: Mapping[str, str],
) -> list[str]:
    """Return a list of secret hygiene violations when exposing `prod` publicly."""
    errors: list[str] = []

    pg_password = effective_var("POSTGRES_PASSWORD", env_vars, proc_env)
    if (
        not pg_password
        or pg_password in INSECURE_POSTGRES_PASSWORDS
        or "CHANGE_ME" in pg_password.upper()
        or len(pg_password) < 12
    ):
        errors.append(
            "POSTGRES_PASSWORD must be a rotated non-default secret (>= 12 chars) in deploy/env/prod.env."
        )

    jwt_key = effective_var("JWT_SIGNING_KEY", env_vars, proc_env)
    if (
        not jwt_key
        or jwt_key in INSECURE_JWT_KEYS
        or "CHANGE_ME" in jwt_key.upper()
        or len(jwt_key) < 32
    ):
        errors.append(
            "JWT_SIGNING_KEY must be a rotated non-default secret (>= 32 chars) in deploy/env/prod.env."
        )

    return errors


def select_tunnel_profile(
    env_vars: Mapping[str, str],
    proc_env: Mapping[str, str],
) -> tuple[str, str]:
    """Return (compose_profile, service_name) for hybrid Cloudflare Tunnel mode."""
    token = effective_var("CLOUDFLARE_TUNNEL_TOKEN", env_vars, proc_env)
    if token:
        return ("tunnel-named", "tunnel-named")
    return ("tunnel", "tunnel")


def extract_quick_tunnel_url(logs: str) -> str | None:
    """Extract the most recent `https://*.trycloudflare.com` URL from cloudflared logs."""
    matches = QUICK_TUNNEL_URL_RE.findall(logs)
    return matches[-1].rstrip("/") if matches else None


def build_compose_base_cmd(
    repo_root: Path,
    env_name: str,
    env_file: Path,
    profiles: tuple[str, ...] = (),
) -> list[str]:
    cmd = [
        "docker",
        "compose",
        "-p",
        f"partnership-{env_name}",
        "--env-file",
        str(env_file),
        "-f",
        str(repo_root / "docker-compose.yml"),
    ]
    for profile in profiles:
        cmd.extend(["--profile", profile])
    return cmd


def wait_for_health(port: str, timeout_seconds: int = 45) -> bool:
    url = f"http://127.0.0.1:{port}/health/ready"
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        try:
            with urlopen(url, timeout=3) as resp:
                if resp.status == 200:
                    print(f"OK: {url} -> 200 ({resp.read().decode('utf-8', errors='ignore').strip()})")
                    return True
        except (URLError, HTTPException, OSError):
            pass
        time.sleep(2)
    print(f"ERROR: {url} did not become healthy within {timeout_seconds}s.", file=sys.stderr)
    return False


def wait_for_quick_tunnel_url(
    base_cmd: list[str],
    repo_root: Path,
    proc_env: Mapping[str, str],
    timeout_seconds: int = 35,
) -> str | None:
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        res = subprocess.run(
            [*base_cmd, "logs", "--no-color", "--tail=200", "tunnel"],
            cwd=repo_root,
            env=dict(proc_env),
            capture_output=True,
            text=True,
            check=False,
        )
        combined = f"{res.stdout}\n{res.stderr}"
        url = extract_quick_tunnel_url(combined)
        if url:
            return url
        time.sleep(2)
    return None


def verify_public_https_smoke(
    public_url: str,
    timeout_seconds: int = 90,
    initial_delay_seconds: float = 0.0,
) -> bool:
    """Verify public HTTPS /healthz (+ security headers) and /health/ready."""
    if initial_delay_seconds > 0:
        time.sleep(initial_delay_seconds)
    base = public_url.rstrip("/")
    healthz_url = f"{base}/healthz"
    ready_url = f"{base}/health/ready"
    deadline = time.monotonic() + timeout_seconds
    last_error = "timeout"

    while time.monotonic() < deadline:
        try:
            req_z = Request(healthz_url, headers={"User-Agent": "PartnerShip-SmokeTest/1.0"})
            with urlopen(req_z, timeout=8) as resp_z:
                if resp_z.status != 200:
                    last_error = f"/healthz returned HTTP {resp_z.status}"
                    time.sleep(3)
                    continue
                lower_headers = {k.lower(): v for k, v in resp_z.headers.items()}
                missing = [h for h in REQUIRED_SECURITY_HEADERS if h not in lower_headers]
                if missing:
                    last_error = f"missing security headers on /healthz: {', '.join(missing)}"
                    time.sleep(3)
                    continue

            req_r = Request(ready_url, headers={"User-Agent": "PartnerShip-SmokeTest/1.0"})
            with urlopen(req_r, timeout=8) as resp_r:
                body = resp_r.read().decode("utf-8", errors="ignore").strip()
                if resp_r.status == 200 and body == "Healthy":
                    print(f"OK: {healthz_url} -> 200 (security headers verified)")
                    print(f"OK: {ready_url} -> 200 ({body})")
                    return True
                last_error = f"/health/ready returned HTTP {resp_r.status} ({body})"
        except (URLError, HTTPException, OSError) as exc:
            last_error = str(exc)
        time.sleep(3)

    print(
        f"ERROR: Public HTTPS smoke test failed for {base} within {timeout_seconds}s ({last_error}).",
        file=sys.stderr,
    )
    return False


def get_running_services(
    repo_root: Path,
    env_name: str,
    env_file: Path,
    proc_env: Mapping[str, str],
) -> set[str]:
    cmd = build_compose_base_cmd(
        repo_root,
        env_name,
        env_file,
        profiles=("tunnel", "tunnel-named"),
    )
    res = subprocess.run(
        [*cmd, "ps", "--services", "--status", "running"],
        cwd=repo_root,
        env=dict(proc_env),
        capture_output=True,
        text=True,
        check=False,
    )
    if res.returncode != 0:
        return set()
    return {line.strip() for line in res.stdout.splitlines() if line.strip()}


def inspect_env_url(
    repo_root: Path,
    env_name: str,
    proc_env: Mapping[str, str],
) -> tuple[str, str, str, str]:
    """Return (env_name, local_web_url, mode, public_url_or_status)."""
    env_file = resolve_env_file(repo_root, env_name)
    env_vars = load_env_file(env_file)
    web_port = env_vars.get("WEB_PORT", "4201")
    local_web = f"http://127.0.0.1:{web_port}"

    running = get_running_services(repo_root, env_name, env_file, proc_env)
    if not running:
        return (env_name, local_web, "stopped", "-")

    if "tunnel-named" in running:
        public_url = effective_var("PUBLIC_URL", env_vars, proc_env) or "(configured in Cloudflare Zero Trust)"
        return (env_name, local_web, "named-tunnel", public_url)

    if "tunnel" in running:
        cmd = build_compose_base_cmd(repo_root, env_name, env_file, profiles=("tunnel",))
        res = subprocess.run(
            [*cmd, "logs", "--no-color", "--tail=200", "tunnel"],
            cwd=repo_root,
            env=dict(proc_env),
            capture_output=True,
            text=True,
            check=False,
        )
        url = extract_quick_tunnel_url(f"{res.stdout}\n{res.stderr}") or "(initializing...)"
        return (env_name, local_web, "quick-tunnel", url)

    return (env_name, local_web, "local-only", "-")


def run_for_env(
    repo_root: Path,
    env_name: str,
    args: argparse.Namespace,
    base_proc_env: Mapping[str, str],
) -> int:
    env_file = resolve_env_file(repo_root, env_name)
    env_vars = load_env_file(env_file)
    project_name = f"partnership-{env_name}"

    proc_env = dict(base_proc_env)
    if args.image:
        proc_env["API_IMAGE"] = args.image
    elif args.build:
        proc_env["API_IMAGE"] = f"partnership-api:{env_name}-local"
        proc_env["WEB_IMAGE"] = f"partnership-web:{env_name}-local"

    if args.action == "health":
        return 0 if wait_for_health(env_vars.get("API_PORT", "8080"), timeout_seconds=10) else 1

    if args.action == "status":
        cmd = build_compose_base_cmd(repo_root, env_name, env_file, profiles=("tunnel", "tunnel-named"))
        return subprocess.run([*cmd, "ps"], cwd=repo_root, env=proc_env, check=False).returncode

    if args.action == "down":
        cmd = build_compose_base_cmd(repo_root, env_name, env_file, profiles=("tunnel", "tunnel-named"))
        return subprocess.run([*cmd, "down"], cwd=repo_root, env=proc_env, check=False).returncode

    # Action == "up"
    profiles: tuple[str, ...] = ()
    tunnel_service: str | None = None
    if args.public:
        if env_name == "prod":
            violations = validate_prod_public_secrets(env_vars, proc_env)
            if violations:
                print(
                    "ERROR: Refusing to expose 'prod' publicly with insecure or default secrets:",
                    file=sys.stderr,
                )
                for item in violations:
                    print(f"  - {item}", file=sys.stderr)
                return 2
        profile_name, tunnel_service = select_tunnel_profile(env_vars, proc_env)
        profiles = (profile_name,)

    base_cmd = build_compose_base_cmd(repo_root, env_name, env_file, profiles=profiles)

    if args.pull and not args.build:
        pull_services = ["api", "web"]
        if tunnel_service:
            pull_services.append(tunnel_service)
        pull_rc = subprocess.run([*base_cmd, "pull", *pull_services], cwd=repo_root, env=proc_env, check=False).returncode
        if pull_rc != 0:
            return pull_rc

    up_cmd = [*base_cmd, "up", "-d"]
    if args.build:
        up_cmd.append("--build")

    mode_label = f"public ({tunnel_service})" if tunnel_service else "local-only"
    print(
        f"==> Starting {project_name} [{mode_label}] using {env_file.relative_to(repo_root)} "
        f"(api: {proc_env.get('API_IMAGE', env_vars.get('API_IMAGE'))}, "
        f"web: {proc_env.get('WEB_IMAGE', env_vars.get('WEB_IMAGE'))})"
    )
    rc = subprocess.run(up_cmd, cwd=repo_root, env=proc_env, check=False).returncode
    if rc != 0:
        return rc

    if not args.no_wait:
        api_port = env_vars.get("API_PORT", "8080")
        web_port = env_vars.get("WEB_PORT", "4201")
        if not wait_for_health(api_port):
            return 1
        print(f"OK: Frontend SPA (local) -> http://127.0.0.1:{web_port}")
        print(f"OK: Backend API  (local) -> http://127.0.0.1:{api_port}/scalar")

        if tunnel_service == "tunnel":
            public_url = wait_for_quick_tunnel_url(base_cmd, repo_root, proc_env)
            if not public_url:
                print(
                    "ERROR: Could not detect Quick Tunnel URL (*.trycloudflare.com) in tunnel logs.",
                    file=sys.stderr,
                )
                return 1
            print(f"OK: Public HTTPS (Quick Tunnel) -> {public_url}")
            if not verify_public_https_smoke(public_url, timeout_seconds=90, initial_delay_seconds=6.0):
                return 1
        elif tunnel_service == "tunnel-named":
            public_url = effective_var("PUBLIC_URL", env_vars, proc_env)
            if public_url:
                print(f"OK: Public HTTPS (Named Tunnel) -> {public_url}")
                if not verify_public_https_smoke(public_url):
                    return 1
            else:
                print(
                    "OK: Named Tunnel started (set PUBLIC_URL in deploy/env/<env>.env to enable automatic HTTPS smoke checks)."
                )

    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Manage isolated Partnership Docker environments and optional Cloudflare Tunnels."
    )
    parser.add_argument(
        "env",
        choices=VALID_TARGETS,
        help="Target environment (dev|staging|preprod|prod|all)",
    )
    parser.add_argument(
        "action",
        nargs="?",
        default="up",
        choices=VALID_ACTIONS,
        help="Action to perform (default: up)",
    )
    parser.add_argument(
        "--public",
        action="store_true",
        help="Expose the environment over public HTTPS via Cloudflare Tunnel (Quick Tunnel by default, or Named Tunnel when CLOUDFLARE_TUNNEL_TOKEN is set)",
    )
    parser.add_argument(
        "--build",
        action="store_true",
        help="Build API and Web images locally instead of pulling from Registry",
    )
    parser.add_argument(
        "--pull",
        action="store_true",
        help="Pull latest promoted images from GitLab Container Registry",
    )
    parser.add_argument(
        "--image",
        default=None,
        help="Override API_IMAGE (e.g. registry.../api:sha-abc1234)",
    )
    parser.add_argument(
        "--no-wait",
        action="store_true",
        help="Skip waiting for /health/ready and external HTTPS smoke checks after `up`",
    )
    args = parser.parse_args(argv)

    repo_root = Path(__file__).resolve().parents[2]
    targets = VALID_ENVS if args.env == "all" else (args.env,)

    if args.action == "urls":
        rows = [inspect_env_url(repo_root, env_name, os.environ) for env_name in targets]
        print(f"{'ENV':<9} {'LOCAL WEB':<24} {'MODE':<14} {'PUBLIC HTTPS URL'}")
        print("-" * 88)
        for env_name, local_web, mode, public_url in rows:
            print(f"{env_name:<9} {local_web:<24} {mode:<14} {public_url}")
        return 0

    final_rc = 0
    for env_name in targets:
        rc = run_for_env(repo_root, env_name, args, os.environ)
        if rc != 0:
            final_rc = rc
            if args.action == "up":
                return rc
    return final_rc


if __name__ == "__main__":
    sys.exit(main())
