#!/usr/bin/env python3
"""Cross-platform helper to manage Partnership's 4 isolated Docker Compose environments.

Usage:
  python scripts/deploy/env_up.py dev --build          # Build local image & boot partnership-dev (:8081)
  python scripts/deploy/env_up.py staging --pull       # Pull promoted :staging image & boot (:8082)
  python scripts/deploy/env_up.py preprod --image <img:tag>
  python scripts/deploy/env_up.py prod status
  python scripts/deploy/env_up.py dev down
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
import time
from pathlib import Path
from http.client import HTTPException
from urllib.error import URLError
from urllib.request import urlopen


VALID_ENVS = ("dev", "staging", "preprod", "prod")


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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Manage isolated Partnership Docker environments.")
    parser.add_argument("env", choices=VALID_ENVS, help="Target environment (dev|staging|preprod|prod)")
    parser.add_argument(
        "action",
        nargs="?",
        default="up",
        choices=("up", "down", "status", "health"),
        help="Action to perform (default: up)",
    )
    parser.add_argument("--build", action="store_true", help="Build API image locally instead of pulling from Registry")
    parser.add_argument("--pull", action="store_true", help="Pull latest promoted image from GitLab Container Registry")
    parser.add_argument("--image", default=None, help="Override API_IMAGE (e.g. registry.../api:sha-abc1234)")
    parser.add_argument("--no-wait", action="store_true", help="Skip waiting for /health/ready after `up`")
    args = parser.parse_args(argv)

    repo_root = Path(__file__).resolve().parents[2]
    env_file = resolve_env_file(repo_root, args.env)
    env_vars = load_env_file(env_file)
    project_name = f"partnership-{args.env}"

    proc_env = os.environ.copy()
    if args.image:
        proc_env["API_IMAGE"] = args.image
    elif args.build:
        proc_env["API_IMAGE"] = f"partnership-api:{args.env}-local"
        proc_env["WEB_IMAGE"] = f"partnership-web:{args.env}-local"

    base_cmd = [
        "docker",
        "compose",
        "-p",
        project_name,
        "--env-file",
        str(env_file),
        "-f",
        str(repo_root / "docker-compose.yml"),
    ]

    if args.action == "health":
        return 0 if wait_for_health(env_vars.get("API_PORT", "8080"), timeout_seconds=10) else 1

    if args.action == "status":
        return subprocess.run([*base_cmd, "ps"], cwd=repo_root, env=proc_env, check=False).returncode

    if args.action == "down":
        return subprocess.run([*base_cmd, "down"], cwd=repo_root, env=proc_env, check=False).returncode

    if args.pull and not args.build:
        pull_rc = subprocess.run([*base_cmd, "pull", "api", "web"], cwd=repo_root, env=proc_env, check=False).returncode
        if pull_rc != 0:
            return pull_rc

    up_cmd = [*base_cmd, "up", "-d"]
    if args.build:
        up_cmd.append("--build")

    print(
        f"==> Starting {project_name} using {env_file.relative_to(repo_root)} "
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
        print(f"OK: Frontend SPA -> http://localhost:{web_port}")
        print(f"OK: Backend API  -> http://localhost:{api_port}/scalar")

    return 0


if __name__ == "__main__":
    sys.exit(main())
