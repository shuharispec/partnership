#!/usr/bin/env python3
"""Unit tests for GitLab CI Kanban sync decision and monotonic label logic."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sync_kanban  # noqa: E402


class TestSyncKanban(unittest.TestCase):
    def test_upstream_refin_push_and_merge(self) -> None:
        push_action = sync_kanban.decide_action({"CI_COMMIT_BRANCH": "refin/4-api-contract"})
        self.assertEqual(push_action["mode"], "issue")
        self.assertEqual(push_action["issue_id"], 4)
        self.assertEqual(push_action["target_stage"], "Refin")

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            spec = root / "docs" / "specs" / "issue-4.md"
            spec.parent.mkdir(parents=True)
            spec.write_text("---\nneeds-prototype: true\n---\n# Spec\n", encoding="utf-8")

            merge_proto = sync_kanban.decide_action(
                {
                    "CI_COMMIT_BRANCH": "main",
                    "CI_DEFAULT_BRANCH": "main",
                    "CI_COMMIT_MESSAGE": "Merge branch 'refin/4-api-contract' into 'main'",
                },
                repo_root=root,
            )
            self.assertEqual(merge_proto["target_stage"], "ProtBacklog")

            spec.write_text("# Spec without prototype\n", encoding="utf-8")
            merge_dev = sync_kanban.decide_action(
                {
                    "CI_COMMIT_BRANCH": "main",
                    "CI_DEFAULT_BRANCH": "main",
                    "CI_COMMIT_MESSAGE": "Merge branch 'refin/4-api-contract' into 'main'",
                },
                repo_root=root,
            )
            self.assertEqual(merge_dev["target_stage"], "DevBacklog")

    def test_proto_and_feature_and_mr_events(self) -> None:
        proto_push = sync_kanban.decide_action({"CI_COMMIT_BRANCH": "proto/6-partner-ui"})
        self.assertEqual(proto_push["target_stage"], "Prototype")

        dev_push = sync_kanban.decide_action({"CI_COMMIT_BRANCH": "feature/5-scaffold"})
        self.assertEqual(dev_push["target_stage"], "Development")

        draft_mr = sync_kanban.decide_action(
            {
                "CI_PIPELINE_SOURCE": "merge_request_event",
                "CI_MERGE_REQUEST_SOURCE_BRANCH_NAME": "feature/5-scaffold",
                "CI_MERGE_REQUEST_TITLE": "Draft: scaffold solution",
            }
        )
        self.assertIsNone(draft_mr)

        ready_mr = sync_kanban.decide_action(
            {
                "CI_PIPELINE_SOURCE": "merge_request_event",
                "CI_MERGE_REQUEST_SOURCE_BRANCH_NAME": "feature/5-scaffold",
                "CI_MERGE_REQUEST_TITLE": "feat(#5): scaffold .NET 8 solution",
            }
        )
        self.assertEqual(ready_mr["target_stage"], "Development")

        merge_to_main = sync_kanban.decide_action(
            {
                "CI_COMMIT_BRANCH": "main",
                "CI_DEFAULT_BRANCH": "main",
                "CI_COMMIT_MESSAGE": "Merge branch 'feature/5-scaffold' into 'main'",
            }
        )
        self.assertEqual(merge_to_main["target_stage"], "QABacklog")

        staging_promo = sync_kanban.decide_action({"PROMOTE_TO_STAGING": "true"})
        self.assertEqual(staging_promo["from_stage"], "Done")
        self.assertEqual(staging_promo["target_stage"], "StagingBacklog")

    def test_release_tags_and_monotonic_guard(self) -> None:
        rc = sync_kanban.decide_action({"CI_COMMIT_TAG": "v0.1.0-rc.1"})
        self.assertEqual(rc["from_stage"], "StagingValidated")
        self.assertEqual(rc["target_stage"], "PreProdBacklog")
        self.assertFalse(rc["close"])

        final = sync_kanban.decide_action({"CI_COMMIT_TAG": "v0.1.0"})
        self.assertEqual(final["from_stage"], "PreProdValidated")
        self.assertEqual(final["target_stage"], "Closed")
        self.assertTrue(final["close"])

        # Monotonic guard: never move backward from QABacklog to Development
        self.assertIsNone(
            sync_kanban.compute_next_labels(["QABacklog", "type:feature"], "Development")
        )
        # Forward progression swaps stage label and keeps auxiliary labels
        next_lbls = sync_kanban.compute_next_labels(["RefinBacklog", "type:docs", "prio:high"], "Refin")
        self.assertEqual(next_lbls, ["type:docs", "prio:high", "Refin"])

    def test_hotfix_fast_lane_skips_staging_to_preprod(self) -> None:
        push = sync_kanban.decide_action({"CI_COMMIT_BRANCH": "hotfix/99-urgent-taxid"})
        self.assertEqual(push["target_stage"], "Development")
        self.assertEqual(push["issue_id"], 99)

        mr = sync_kanban.decide_action(
            {
                "CI_PIPELINE_SOURCE": "merge_request_event",
                "CI_MERGE_REQUEST_SOURCE_BRANCH_NAME": "hotfix/99-urgent-taxid",
                "CI_MERGE_REQUEST_TITLE": "fix(#99): urgent TaxId normalization patch",
            }
        )
        self.assertEqual(mr["target_stage"], "Development")

        merge = sync_kanban.decide_action(
            {
                "CI_COMMIT_BRANCH": "main",
                "CI_DEFAULT_BRANCH": "main",
                "CI_COMMIT_MESSAGE": "Merge branch 'hotfix/99-urgent-taxid' into 'main'",
            }
        )
        self.assertEqual(merge["target_stage"], "PreProdBacklog")
        self.assertEqual(merge["issue_id"], 99)


if __name__ == "__main__":
    unittest.main()
