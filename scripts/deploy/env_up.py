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
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timezone
from http.client import HTTPException
from pathlib import Path
from typing import Mapping
from urllib.error import URLError
from urllib.parse import quote
from urllib.request import Request, urlopen


VALID_ENVS = ("dev", "staging", "preprod", "prod")
PROMOTED_ENVS = frozenset({"staging", "preprod", "prod"})
VALID_TARGETS = (*VALID_ENVS, "all")
VALID_ACTIONS = ("up", "down", "status", "health", "urls")

QUICK_TUNNEL_URL_RE = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com", re.IGNORECASE)
MARKDOWN_LINK_RE = re.compile(r"\[[^\]]*\]\((https?://[^)\s]+)\)")
PUBLIC_URLS_START_MARKER = "<!-- PUBLIC-URLS:START -->"
PUBLIC_URLS_END_MARKER = "<!-- PUBLIC-URLS:END -->"
PUBLIC_URLS_DOC_PATHS = ("README.md", "docs/architecture/08-environments-and-deploy.md")
DEFAULT_GITLAB_PROJECT_PATH = "wladimir_l_com/partnership"
GITLAB_DOCS_BRANCH = "main"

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


def should_pull_images(
    env_name: str,
    *,
    pull: bool,
    build: bool,
    no_pull: bool = False,
) -> bool:
    """Pull by default for promoted environments unless --build or --no-pull is set."""
    if build or no_pull:
        return False
    return pull or env_name in PROMOTED_ENVS


def utc_timestamp_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


def _default_public_url_row() -> dict[str, str]:
    return {"status": "Offline", "url": "-", "mode": "-", "updated_at": "-"}


def _extract_cell_url(cell: str) -> str:
    cleaned = cell.strip().strip("`")
    match = MARKDOWN_LINK_RE.search(cleaned)
    if match:
        return match.group(1).strip()
    return cleaned or "-"


def parse_public_urls_table(content: str) -> dict[str, dict[str, str]]:
    """Parse existing environment rows from a PUBLIC-URLS marker block."""
    rows = {env_name: _default_public_url_row() for env_name in VALID_ENVS}
    start = content.find(PUBLIC_URLS_START_MARKER)
    end = content.find(PUBLIC_URLS_END_MARKER)
    if start == -1 or end == -1 or end <= start:
        return rows

    block = content[start:end]
    for line in block.splitlines():
        stripped = line.strip()
        if not stripped.startswith("|"):
            continue
        cells = [part.strip() for part in stripped.strip("|").split("|")]
        if len(cells) < 5:
            continue
        env_key = cells[0].strip("`").strip().lower()
        if env_key not in rows:
            continue
        rows[env_key] = {
            "status": cells[1].strip() or "Offline",
            "url": _extract_cell_url(cells[2]),
            "mode": cells[3].strip().strip("`") or "-",
            "updated_at": cells[4].strip().strip("`") or "-",
        }
    return rows


def merge_public_urls_rows(
    existing: Mapping[str, Mapping[str, str]],
    updates: Mapping[str, Mapping[str, str]],
) -> dict[str, dict[str, str]]:
    """Incrementally merge environment updates while preserving untouched rows."""
    merged: dict[str, dict[str, str]] = {}
    for env_name in VALID_ENVS:
        base = dict(existing.get(env_name, _default_public_url_row()))
        if env_name in updates:
            base.update(updates[env_name])
        merged[env_name] = base
    return merged


def has_meaningful_public_url_change(
    existing: Mapping[str, Mapping[str, str]],
    merged: Mapping[str, Mapping[str, str]],
) -> bool:
    """Return True if any environment's status, URL, or mode changed."""
    for env_name in VALID_ENVS:
        before = existing.get(env_name, _default_public_url_row())
        after = merged.get(env_name, _default_public_url_row())
        before_key = (before.get("status", ""), before.get("url", ""), before.get("mode", ""))
        after_key = (after.get("status", ""), after.get("url", ""), after.get("mode", ""))
        if before_key != after_key:
            return True
    return False


def render_public_urls_block(rows: Mapping[str, Mapping[str, str]]) -> str:
    """Render the canonical PUBLIC-URLS Markdown block."""
    lines = [
        PUBLIC_URLS_START_MARKER,
        "## 🌐 Ambientes Públicos (HTTPS)",
        "",
        "> Atualizado automaticamente por `scripts/deploy/env_up.py` (`--public` / `down`).",
        "",
        "| Ambiente | Status | URL Pública (HTTPS) | Modo | Atualizado em (UTC) |",
        "| :--- | :---: | :--- | :---: | :---: |",
    ]
    for env_name in VALID_ENVS:
        row = rows.get(env_name, _default_public_url_row())
        status = row.get("status", "Offline")
        url = row.get("url", "-")
        mode = row.get("mode", "-")
        updated_at = row.get("updated_at", "-")
        url_cell = f"[{url}]({url})" if url.startswith(("http://", "https://")) else f"`{url}`"
        updated_cell = f"`{updated_at}`" if updated_at != "-" else "`-`"
        lines.append(f"| `{env_name}` | {status} | {url_cell} | {mode} | {updated_cell} |")
    lines.append(PUBLIC_URLS_END_MARKER)
    return "\n".join(lines)


def replace_public_urls_block(content: str, block: str) -> str | None:
    """Replace the PUBLIC-URLS marker block in content; return None if markers are missing."""
    start = content.find(PUBLIC_URLS_START_MARKER)
    end = content.find(PUBLIC_URLS_END_MARKER)
    if start == -1 or end == -1 or end <= start:
        return None
    end_inclusive = end + len(PUBLIC_URLS_END_MARKER)
    return f"{content[:start]}{block}{content[end_inclusive:]}"


def apply_public_urls_update(
    content: str,
    updates: Mapping[str, Mapping[str, str]],
) -> tuple[str | None, bool]:
    """Return (updated_content, changed) for a Markdown document with PUBLIC-URLS markers."""
    existing = parse_public_urls_table(content)
    merged = merge_public_urls_rows(existing, updates)
    if not has_meaningful_public_url_change(existing, merged):
        return (None, False)
    rendered = render_public_urls_block(merged)
    updated = replace_public_urls_block(content, rendered)
    if updated is None or updated == content:
        return (None, False)
    return (updated, True)


def sync_local_public_urls_docs(
    repo_root: Path,
    updates: Mapping[str, Mapping[str, str]],
) -> list[str]:
    """Update local documentation files containing PUBLIC-URLS marker blocks."""
    changed_paths: list[str] = []
    for rel_path in PUBLIC_URLS_DOC_PATHS:
        doc_path = repo_root / rel_path
        if not doc_path.is_file():
            continue
        original = doc_path.read_text(encoding="utf-8")
        updated, changed = apply_public_urls_update(original, updates)
        if changed and updated is not None:
            doc_path.write_text(updated, encoding="utf-8")
            changed_paths.append(rel_path)
    return changed_paths


def resolve_gitlab_project_path(repo_root: Path) -> str:
    """Infer GitLab owner/project path from git origin remote, falling back to default."""
    res = subprocess.run(
        ["git", "-C", str(repo_root), "remote", "get-url", "origin"],
        capture_output=True,
        text=True,
        check=False,
    )
    if res.returncode != 0:
        return DEFAULT_GITLAB_PROJECT_PATH
    remote = res.stdout.strip()
    match = re.search(r"gitlab\.com[:/](.+?)(?:\.git)?$", remote)
    return match.group(1).strip("/") if match else DEFAULT_GITLAB_PROJECT_PATH


def sync_remote_gitlab_public_urls_docs(
    repo_root: Path,
    updates: Mapping[str, Mapping[str, str]],
    *,
    branch: str = GITLAB_DOCS_BRANCH,
) -> bool:
    """Publish an atomic [skip ci] commit to GitLab main updating PUBLIC-URLS blocks."""
    project_path = resolve_gitlab_project_path(repo_root)
    encoded_project = quote(project_path, safe="")
    actions: list[dict[str, str]] = []

    for rel_path in PUBLIC_URLS_DOC_PATHS:
        encoded_file = quote(rel_path, safe="")
        try:
            get_res = subprocess.run(
                [
                    "glab",
                    "api",
                    f"projects/{encoded_project}/repository/files/{encoded_file}/raw?ref={branch}",
                ],
                cwd=repo_root,
                capture_output=True,
                text=True,
                encoding="utf-8",
                check=False,
            )
        except OSError as exc:
            print(f"WARNING: Could not sync public URLs to GitLab '{branch}' ({exc}).", file=sys.stderr)
            return False

        if get_res.returncode != 0:
            err = (get_res.stderr or get_res.stdout).strip().splitlines()
            detail = err[-1] if err else f"exit {get_res.returncode}"
            print(
                f"WARNING: Could not fetch '{rel_path}' from GitLab '{branch}' ({detail}); skipping remote doc sync.",
                file=sys.stderr,
            )
            return False

        updated, changed = apply_public_urls_update(get_res.stdout, updates)
        if changed and updated is not None:
            actions.append({"action": "update", "file_path": rel_path, "content": updated})

    if not actions:
        return False

    env_list = ", ".join(sorted(updates.keys()))
    payload = json.dumps(
        {
            "branch": branch,
            "commit_message": f"docs(env): update public URLs ({env_list}) [skip ci]",
            "actions": actions,
        },
        ensure_ascii=False,
    )
    try:
        post_res = subprocess.run(
            [
                "glab",
                "api",
                "--method",
                "POST",
                f"projects/{encoded_project}/repository/commits",
                "--header",
                "Content-Type: application/json",
                "--input",
                "-",
            ],
            cwd=repo_root,
            input=payload,
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=False,
        )
    except OSError as exc:
        print(f"WARNING: Could not commit public URLs to GitLab '{branch}' ({exc}).", file=sys.stderr)
        return False

    if post_res.returncode != 0:
        err = (post_res.stderr or post_res.stdout).strip().splitlines()
        detail = err[-1] if err else f"exit {post_res.returncode}"
        print(
            f"WARNING: Could not commit public URLs to GitLab '{branch}' ({detail}).",
            file=sys.stderr,
        )
        return False

    print(f"OK: Synced public URLs to GitLab '{branch}' ({', '.join(a['file_path'] for a in actions)}) [skip ci]")
    return True


def sync_public_urls_docs(
    repo_root: Path,
    updates: Mapping[str, Mapping[str, str]],
) -> None:
    """Update local docs and sync to remote GitLab main (non-blocking on remote failure)."""
    if not updates:
        return
    local_changed = sync_local_public_urls_docs(repo_root, updates)
    if local_changed:
        print(f"OK: Updated local public URLs docs ({', '.join(local_changed)})")
    sync_remote_gitlab_public_urls_docs(repo_root, updates)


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
    pending_doc_updates: dict[str, dict[str, str]] | None = None,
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
        rc = subprocess.run([*cmd, "down"], cwd=repo_root, env=proc_env, check=False).returncode
        if rc == 0 and pending_doc_updates is not None and not args.no_sync_docs:
            pending_doc_updates[env_name] = {
                "status": "Offline",
                "url": "-",
                "mode": "-",
                "updated_at": utc_timestamp_now(),
            }
        return rc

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

    if should_pull_images(env_name, pull=args.pull, build=args.build, no_pull=args.no_pull):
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
            if pending_doc_updates is not None and not args.no_sync_docs:
                pending_doc_updates[env_name] = {
                    "status": "Online",
                    "url": public_url,
                    "mode": "Quick Tunnel",
                    "updated_at": utc_timestamp_now(),
                }
        elif tunnel_service == "tunnel-named":
            public_url = effective_var("PUBLIC_URL", env_vars, proc_env)
            if public_url:
                print(f"OK: Public HTTPS (Named Tunnel) -> {public_url}")
                if not verify_public_https_smoke(public_url):
                    return 1
                if pending_doc_updates is not None and not args.no_sync_docs:
                    pending_doc_updates[env_name] = {
                        "status": "Online",
                        "url": public_url,
                        "mode": "Named Tunnel",
                        "updated_at": utc_timestamp_now(),
                    }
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
        help="Pull latest promoted images from GitLab Container Registry (automatic for staging/preprod/prod unless --build or --no-pull is set)",
    )
    parser.add_argument(
        "--no-pull",
        action="store_true",
        help="Skip automatic registry pull for staging/preprod/prod and reuse locally cached images",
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
    parser.add_argument(
        "--no-sync-docs",
        action="store_true",
        help="Skip automatic README.md / docs/architecture/08-environments-and-deploy.md and GitLab main URL sync",
    )
    parser.add_argument(
        "--sync-docs",
        action="store_true",
        help="With `urls`, sync discovered active/offline public URLs into docs and GitLab main",
    )
    args = parser.parse_args(argv)

    repo_root = Path(__file__).resolve().parents[2]
    targets = VALID_ENVS if args.env == "all" else (args.env,)

    if args.action == "urls":
        rows = [inspect_env_url(repo_root, env_name, os.environ) for env_name in targets]
        print(f"{'ENV':<9} {'LOCAL WEB':<24} {'MODE':<14} {'PUBLIC HTTPS URL'}")
        print("-" * 88)
        url_updates: dict[str, dict[str, str]] = {}
        now_ts = utc_timestamp_now()
        for env_name, local_web, mode, public_url in rows:
            print(f"{env_name:<9} {local_web:<24} {mode:<14} {public_url}")
            if args.sync_docs and not args.no_sync_docs:
                if mode == "quick-tunnel" and public_url.startswith("https://"):
                    url_updates[env_name] = {
                        "status": "Online",
                        "url": public_url,
                        "mode": "Quick Tunnel",
                        "updated_at": now_ts,
                    }
                elif mode == "named-tunnel" and public_url.startswith("https://"):
                    url_updates[env_name] = {
                        "status": "Online",
                        "url": public_url,
                        "mode": "Named Tunnel",
                        "updated_at": now_ts,
                    }
                elif mode in ("stopped", "local-only"):
                    url_updates[env_name] = {
                        "status": "Offline",
                        "url": "-",
                        "mode": "-",
                        "updated_at": now_ts,
                    }
        if url_updates:
            sync_public_urls_docs(repo_root, url_updates)
        return 0

    final_rc = 0
    pending_doc_updates: dict[str, dict[str, str]] = {}
    for env_name in targets:
        rc = run_for_env(repo_root, env_name, args, os.environ, pending_doc_updates=pending_doc_updates)
        if rc != 0:
            final_rc = rc
            if args.action == "up":
                if pending_doc_updates:
                    sync_public_urls_docs(repo_root, pending_doc_updates)
                return rc
    if pending_doc_updates:
        sync_public_urls_docs(repo_root, pending_doc_updates)
    return final_rc


if __name__ == "__main__":
    sys.exit(main())
