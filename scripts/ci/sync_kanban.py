#!/usr/bin/env python3
"""GitLab CI event-driven Kanban board synchronizer (Python 3 stdlib only).

Maps Git branch prefixes, Merge Requests, merges to `main`, and SemVer tags
directly to the 17-stage GitLab Free Kanban board:
  - Push `refin/<id>-*`                 -> Refin
  - Merge `refin/<id>-*` into `main`    -> ProtBacklog (if needs-prototype) else DevBacklog
  - Push `proto/<id>-*`                 -> Prototype
  - Merge `proto/<id>-*` into `main`    -> DevBacklog
  - Push `feature|fix|chore|hotfix/<id>-*` -> Development
  - Open MR on `feature|fix|chore|hotfix/*` -> Development (CI verification)
  - Merge `feature|fix|chore/*` to main   -> QABacklog (triggers deploy:dev for QA)
  - Manual `deploy:staging` on main     -> StagingBacklog (promotes Done issues)
  - Merge `hotfix/*` to main            -> PreProdBacklog (urgent fast-lane, skips Staging)
  - Tag `v*-rc*`                        -> PreProdBacklog (promotes StagingValidated issues)
  - Tag `v*` (final SemVer)             -> Closed (promotes PreProdValidated issues)
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path
from typing import Any
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


STAGE_ORDER: list[str] = [
    "RefinBacklog",
    "Refin",
    "ProtBacklog",
    "Prototype",
    "DevBacklog",
    "Development",
    "QABacklog",
    "QA",
    "Done",
    "StagingBacklog",
    "StagingValidation",
    "StagingValidated",
    "PreProdBacklog",
    "PreProdValidation",
    "PreProdValidated",
]

STAGE_INDEX: dict[str, int] = {name: idx for idx, name in enumerate(STAGE_ORDER)}

BRANCH_PATTERN = re.compile(
    r"^(?P<prefix>refin|proto|feature|fix|chore|hotfix)/(?P<id>\d+)(?:-[a-zA-Z0-9._-]+)?$"
)
MERGE_BRANCH_PATTERN = re.compile(
    r"(?P<prefix>refin|proto|feature|fix|chore|hotfix)/(?P<id>\d+)(?:-[a-zA-Z0-9._-]+)?"
)
SEMVER_RC_PATTERN = re.compile(r"^v\d+\.\d+\.\d+-rc\.\d+$")
SEMVER_FINAL_PATTERN = re.compile(r"^v\d+\.\d+\.\d+$")


def parse_branch(branch: str) -> tuple[str, int] | None:
    """Extract (prefix, issue_iid) from a standardized branch name."""
    match = BRANCH_PATTERN.match((branch or "").strip())
    if not match:
        return None
    return match.group("prefix"), int(match.group("id"))


def extract_merged_branch(commit_message: str) -> tuple[str, int] | None:
    """Extract (prefix, issue_iid) from a GitLab merge commit message on `main`."""
    match = MERGE_BRANCH_PATTERN.search(commit_message or "")
    if not match:
        return None
    return match.group("prefix"), int(match.group("id"))


def spec_needs_prototype(issue_id: int, repo_root: Path | None = None) -> bool:
    """Check if docs/specs/issue-<id>.md explicitly declares `needs-prototype: true`."""
    root = repo_root or Path.cwd()
    spec_file = root / "docs" / "specs" / f"issue-{issue_id}.md"
    if not spec_file.is_file():
        return False
    text = spec_file.read_text(encoding="utf-8", errors="ignore")
    return bool(re.search(r"(?im)^\s*needs-prototype\s*:\s*true\s*$", text))


def decide_action(env: dict[str, str], repo_root: Path | None = None) -> dict[str, Any] | None:
    """Determine the Kanban transition from GitLab CI environment variables.

    Returns a dict describing the action or None if no transition applies:
      - {"mode": "issue", "issue_id": int, "target_stage": str, "reason": str}
      - {"mode": "promote_stage", "from_stage": str, "target_stage": str, "close": bool, "reason": str}
    """
    pipeline_source = env.get("CI_PIPELINE_SOURCE", "")
    commit_tag = (env.get("CI_COMMIT_TAG") or "").strip()
    commit_branch = (env.get("CI_COMMIT_BRANCH") or "").strip()
    default_branch = (env.get("CI_DEFAULT_BRANCH") or "main").strip()
    mr_source_branch = (env.get("CI_MERGE_REQUEST_SOURCE_BRANCH_NAME") or "").strip()
    mr_title = (env.get("CI_MERGE_REQUEST_TITLE") or "").strip()
    commit_msg = (env.get("CI_COMMIT_MESSAGE") or "").strip()

    # 1. Explicit Staging promotion (manual deploy:staging job)
    if (env.get("PROMOTE_TO_STAGING") or "").strip().lower() == "true":
        return {
            "mode": "promote_stage",
            "from_stage": "Done",
            "target_stage": "StagingBacklog",
            "close": False,
            "reason": "Manual `deploy:staging` promotion triggered from `main`.",
        }

    # 2. Tag events (PreProd / Prod release)
    if commit_tag:
        if SEMVER_RC_PATTERN.match(commit_tag):
            return {
                "mode": "promote_stage",
                "from_stage": "StagingValidated",
                "target_stage": "PreProdBacklog",
                "close": False,
                "reason": f"Release candidate tag `{commit_tag}` pushed.",
            }
        if SEMVER_FINAL_PATTERN.match(commit_tag):
            return {
                "mode": "promote_stage",
                "from_stage": "PreProdValidated",
                "target_stage": "Closed",
                "close": True,
                "reason": f"Production release tag `{commit_tag}` published.",
            }
        return None

    # 3. Merge Request pipeline (remains in Development until merged to main -> Dev)
    if pipeline_source == "merge_request_event" and mr_source_branch:
        parsed = parse_branch(mr_source_branch)
        if not parsed:
            return None
        prefix, issue_id = parsed
        is_draft = mr_title.lower().startswith(("draft:", "wip:"))
        if prefix in ("feature", "fix", "chore", "hotfix") and not is_draft:
            return {
                "mode": "issue",
                "issue_id": issue_id,
                "target_stage": "Development",
                "reason": f"Ready MR opened from `{mr_source_branch}` (awaiting merge to `{default_branch}` for `Dev` deployment).",
            }
        return None

    # 3. Merge into default branch (`main`)
    if commit_branch == default_branch:
        merged = extract_merged_branch(commit_msg)
        if not merged:
            return None
        prefix, issue_id = merged
        if prefix == "refin":
            next_stage = "ProtBacklog" if spec_needs_prototype(issue_id, repo_root) else "DevBacklog"
            return {
                "mode": "issue",
                "issue_id": issue_id,
                "target_stage": next_stage,
                "reason": f"Refinement branch `refin/{issue_id}` merged into `{default_branch}`.",
            }
        if prefix == "proto":
            return {
                "mode": "issue",
                "issue_id": issue_id,
                "target_stage": "DevBacklog",
                "reason": f"Prototype branch `proto/{issue_id}` merged into `{default_branch}`.",
            }
        if prefix == "hotfix":
            return {
                "mode": "issue",
                "issue_id": issue_id,
                "target_stage": "PreProdBacklog",
                "reason": f"Urgent hotfix branch `hotfix/{issue_id}` merged into `{default_branch}` (fast-lane to PreProd).",
            }
        if prefix in ("feature", "fix", "chore"):
            return {
                "mode": "issue",
                "issue_id": issue_id,
                "target_stage": "QABacklog",
                "reason": f"Implementation branch `{prefix}/{issue_id}` merged into `{default_branch}` and promoted to `Dev`.",
            }
        return None

    # 4. Feature / Refin / Proto branch push
    if commit_branch:
        parsed = parse_branch(commit_branch)
        if not parsed:
            return None
        prefix, issue_id = parsed
        stage_by_prefix = {
            "refin": "Refin",
            "proto": "Prototype",
            "feature": "Development",
            "fix": "Development",
            "chore": "Development",
            "hotfix": "Development",
        }
        return {
            "mode": "issue",
            "issue_id": issue_id,
            "target_stage": stage_by_prefix[prefix],
            "reason": f"Branch `{commit_branch}` pushed.",
        }

    return None


def api_request(
    api_base: str,
    token: str,
    path: str,
    method: str = "GET",
    data: dict[str, Any] | None = None,
) -> Any:
    url = f"{api_base.rstrip('/')}/{path.lstrip('/')}"
    encoded = urlencode(data).encode("utf-8") if data else None
    req = Request(url, data=encoded, method=method)
    req.add_header("PRIVATE-TOKEN", token)
    if encoded is not None:
        req.add_header("Content-Type", "application/x-www-form-urlencoded")
    try:
        with urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else None
    except HTTPError as exc:
        body = exc.read().decode("utf-8", errors="ignore")
        raise RuntimeError(f"GitLab API {method} {path} failed ({exc.code}): {body}") from exc


def compute_next_labels(current_labels: list[str], target_stage: str, close: bool = False) -> list[str] | None:
    """Return updated label list enforcing monotonic forward progression, or None if no change."""
    current_stages = [lbl for lbl in current_labels if lbl in STAGE_INDEX]
    current_idx = max((STAGE_INDEX[s] for s in current_stages), default=-1)

    if not close:
        target_idx = STAGE_INDEX[target_stage]
        if current_idx >= target_idx:
            return None
        kept = [lbl for lbl in current_labels if lbl not in STAGE_INDEX]
        kept.append(target_stage)
        return kept

    # Closing: strip all stage labels
    return [lbl for lbl in current_labels if lbl not in STAGE_INDEX]


def apply_transition(
    api_base: str,
    project_id: str,
    token: str,
    issue: dict[str, Any],
    target_stage: str,
    reason: str,
    close: bool = False,
    dry_run: bool = False,
) -> bool:
    iid = issue["iid"]
    new_labels = compute_next_labels(issue.get("labels") or [], target_stage, close=close)
    if new_labels is None:
        print(f"  [skip] #{iid} is already at or past '{target_stage}'.")
        return False

    if dry_run:
        print(f"  [dry-run] Would move #{iid} -> '{target_stage}' (close={close}) | {reason}")
        return True

    payload: dict[str, Any] = {"labels": ",".join(new_labels)}
    if close:
        payload["state_event"] = "close"

    api_request(api_base, token, f"projects/{project_id}/issues/{iid}", method="PUT", data=payload)
    api_request(
        api_base,
        token,
        f"projects/{project_id}/issues/{iid}/notes",
        method="POST",
        data={"body": f"[CI] Moved to `{target_stage}`. {reason}"},
    )
    print(f"  [ok] Moved #{iid} -> '{target_stage}' (close={close})")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync GitLab Kanban board from Git/CI events.")
    parser.add_argument("--dry-run", action="store_true", help="Print planned action without calling GitLab API.")
    args = parser.parse_args()

    action = decide_action(dict(os.environ))
    if not action:
        print("No Kanban transition matched this Git/CI event.")
        return 0

    api_base = os.environ.get("CI_API_V4_URL", "https://gitlab.com/api/v4")
    project_id = os.environ.get("CI_PROJECT_ID") or os.environ.get("GITLAB_PROJECT_ID")
    token = os.environ.get("KANBAN_BOT_TOKEN") or os.environ.get("GITLAB_TOKEN")

    if args.dry_run:
        print(f"[dry-run] Planned action: {json.dumps(action)}")
        return 0

    if not project_id or not token:
        print("ERROR: CI_PROJECT_ID and KANBAN_BOT_TOKEN (or GITLAB_TOKEN) must be configured.", file=sys.stderr)
        return 1

    if action["mode"] == "issue":
        issue = api_request(api_base, token, f"projects/{project_id}/issues/{action['issue_id']}")
        if issue.get("state") == "closed":
            print(f"  [skip] #{action['issue_id']} is already closed.")
            return 0
        apply_transition(
            api_base, project_id, token, issue, action["target_stage"], action["reason"], close=False
        )
    elif action["mode"] == "promote_stage":
        issues = api_request(
            api_base,
            token,
            f"projects/{project_id}/issues?state=opened&labels={action['from_stage']}&per_page=100",
        ) or []
        for issue in issues:
            apply_transition(
                api_base,
                project_id,
                token,
                issue,
                action["target_stage"],
                action["reason"],
                close=action["close"],
            )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
