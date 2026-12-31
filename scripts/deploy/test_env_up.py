from __future__ import annotations

import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import env_up  # noqa: E402


class FakeHttpResponse:
    def __init__(self, status: int, body: str, headers: dict[str, str] | None = None) -> None:
        self.status = status
        self._body = body.encode("utf-8")
        self.headers = headers or {}

    def read(self) -> bytes:
        return self._body

    def __enter__(self) -> FakeHttpResponse:
        return self

    def __exit__(self, *args: object) -> None:
        return None


class EnvUpTests(unittest.TestCase):
    def test_validate_prod_public_secrets_rejects_placeholders_and_defaults(self) -> None:
        env_vars = {
            "POSTGRES_PASSWORD": "CHANGE_ME_BEFORE_PROD",
            "JWT_SIGNING_KEY": "dev-only-partnership-jwt-signing-key-min-32-chars!",
        }
        violations = env_up.validate_prod_public_secrets(env_vars, {})
        self.assertEqual(len(violations), 2)
        self.assertTrue(any("POSTGRES_PASSWORD" in v for v in violations))
        self.assertTrue(any("JWT_SIGNING_KEY" in v for v in violations))

    def test_validate_prod_public_secrets_accepts_strong_rotated_secrets(self) -> None:
        env_vars = {
            "POSTGRES_PASSWORD": "StrongProdPgPassword_2026!",
            "JWT_SIGNING_KEY": "SuperStrongRotatedProductionJwtSigningKey_2026_64Chars!",
        }
        violations = env_up.validate_prod_public_secrets(env_vars, {})
        self.assertEqual(violations, [])

    def test_select_tunnel_profile_defaults_to_quick_tunnel(self) -> None:
        self.assertEqual(env_up.select_tunnel_profile({}, {}), ("tunnel", "tunnel"))
        self.assertEqual(
            env_up.select_tunnel_profile({"CLOUDFLARE_TUNNEL_TOKEN": "   "}, {}),
            ("tunnel", "tunnel"),
        )

    def test_select_tunnel_profile_switches_to_named_tunnel_when_token_set(self) -> None:
        self.assertEqual(
            env_up.select_tunnel_profile({"CLOUDFLARE_TUNNEL_TOKEN": "eyJhIjoi..."}, {}),
            ("tunnel-named", "tunnel-named"),
        )
        self.assertEqual(
            env_up.select_tunnel_profile({}, {"CLOUDFLARE_TUNNEL_TOKEN": "token-from-os"}),
            ("tunnel-named", "tunnel-named"),
        )

    def test_extract_quick_tunnel_url_returns_latest_match(self) -> None:
        logs = (
            "2026-12-14T12:00:00Z INF +------------------------------------------------+\n"
            "2026-12-14T12:00:00Z INF |  https://old-example-one.trycloudflare.com     |\n"
            "2026-12-14T12:05:00Z INF |  https://fresh-partner-app.trycloudflare.com   |\n"
        )
        self.assertEqual(
            env_up.extract_quick_tunnel_url(logs),
            "https://fresh-partner-app.trycloudflare.com",
        )
        self.assertIsNone(env_up.extract_quick_tunnel_url("no tunnel url yet"))

    def test_verify_public_https_smoke_succeeds_with_security_headers(self) -> None:
        responses = [
            FakeHttpResponse(
                200,
                "Healthy\n",
                headers={
                    "X-Content-Type-Options": "nosniff",
                    "X-Frame-Options": "DENY",
                    "Referrer-Policy": "strict-origin-when-cross-origin",
                },
            ),
            FakeHttpResponse(200, "Healthy"),
        ]
        with mock.patch.object(env_up, "urlopen", side_effect=responses):
            self.assertTrue(env_up.verify_public_https_smoke("https://demo.trycloudflare.com", timeout_seconds=5))

    def test_verify_public_https_smoke_fails_when_security_headers_missing(self) -> None:
        with (
            mock.patch.object(env_up, "urlopen", return_value=FakeHttpResponse(200, "Healthy\n", headers={})),
            mock.patch.object(env_up.time, "sleep", return_value=None),
            mock.patch("sys.stderr", new=io.StringIO()),
        ):
            self.assertFalse(env_up.verify_public_https_smoke("https://demo.trycloudflare.com", timeout_seconds=0.05))

    def test_prod_public_aborts_before_docker_when_secrets_invalid(self) -> None:
        fake_env_file = Path("/tmp/prod.env.example")
        with (
            mock.patch.object(env_up, "resolve_env_file", return_value=fake_env_file),
            mock.patch.object(
                env_up,
                "load_env_file",
                return_value={
                    "POSTGRES_PASSWORD": "CHANGE_ME_BEFORE_PROD",
                    "JWT_SIGNING_KEY": "CHANGE_ME_BEFORE_PROD_MIN_32_CHARS!",
                },
            ),
            mock.patch.object(env_up.subprocess, "run") as mock_run,
            mock.patch("sys.stderr", new=io.StringIO()),
        ):
            rc = env_up.main(["prod", "--public"])
            self.assertEqual(rc, 2)
            mock_run.assert_not_called()

    def test_should_pull_images_defaults_on_for_promoted_envs(self) -> None:
        self.assertFalse(env_up.should_pull_images("dev", pull=False, build=False))
        self.assertTrue(env_up.should_pull_images("dev", pull=True, build=False))
        for env_name in ("staging", "preprod", "prod"):
            self.assertTrue(env_up.should_pull_images(env_name, pull=False, build=False))
            self.assertFalse(env_up.should_pull_images(env_name, pull=False, build=True))
            self.assertFalse(env_up.should_pull_images(env_name, pull=True, build=True))
            self.assertFalse(env_up.should_pull_images(env_name, pull=False, build=False, no_pull=True))

    def test_staging_up_pulls_automatically_unless_no_pull_is_passed(self) -> None:
        repo_root = Path(env_up.__file__).resolve().parents[2]
        fake_env_file = repo_root / "deploy" / "env" / "staging.env.example"
        ok_proc = mock.Mock(returncode=0)
        with (
            mock.patch.object(env_up, "resolve_env_file", return_value=fake_env_file),
            mock.patch.object(
                env_up,
                "load_env_file",
                return_value={
                    "API_IMAGE": "registry.gitlab.com/wladimir_l_com/partnership/api:staging",
                    "WEB_IMAGE": "registry.gitlab.com/wladimir_l_com/partnership/web:staging",
                },
            ),
            mock.patch.object(env_up.subprocess, "run", return_value=ok_proc) as mock_run,
            mock.patch("sys.stdout", new=io.StringIO()),
        ):
            rc = env_up.main(["staging", "--no-wait"])
            self.assertEqual(rc, 0)
            called_cmds = [call.args[0] for call in mock_run.call_args_list]
            self.assertEqual(len(called_cmds), 2)
            self.assertEqual(called_cmds[0][-3:], ["pull", "api", "web"])
            self.assertEqual(called_cmds[1][-2:], ["up", "-d"])

            mock_run.reset_mock()
            rc_no_pull = env_up.main(["staging", "--no-pull", "--no-wait"])
            self.assertEqual(rc_no_pull, 0)
            called_cmds_no_pull = [call.args[0] for call in mock_run.call_args_list]
            self.assertEqual(len(called_cmds_no_pull), 1)
            self.assertEqual(called_cmds_no_pull[0][-2:], ["up", "-d"])

    def test_incremental_merge_updates_only_target_env_and_preserves_others(self) -> None:
        initial_doc = (
            "# Title\n\n"
            + env_up.render_public_urls_block(
                {
                    "dev": {
                        "status": "Online",
                        "url": "https://dev-one.trycloudflare.com",
                        "mode": "Quick Tunnel",
                        "updated_at": "2026-12-14 10:00 UTC",
                    },
                    "staging": {"status": "Offline", "url": "-", "mode": "-", "updated_at": "-"},
                    "preprod": {"status": "Offline", "url": "-", "mode": "-", "updated_at": "-"},
                    "prod": {
                        "status": "Online",
                        "url": "https://app.partnership.example",
                        "mode": "Named Tunnel",
                        "updated_at": "2026-12-14 09:00 UTC",
                    },
                }
            )
            + "\n\nFooter\n"
        )

        updated_doc, changed = env_up.apply_public_urls_update(
            initial_doc,
            {
                "staging": {
                    "status": "Online",
                    "url": "https://stg-two.trycloudflare.com",
                    "mode": "Quick Tunnel",
                    "updated_at": "2026-12-14 12:00 UTC",
                }
            },
        )
        self.assertTrue(changed)
        assert updated_doc is not None
        parsed = env_up.parse_public_urls_table(updated_doc)
        self.assertEqual(parsed["dev"]["url"], "https://dev-one.trycloudflare.com")
        self.assertEqual(parsed["staging"]["url"], "https://stg-two.trycloudflare.com")
        self.assertEqual(parsed["staging"]["status"], "Online")
        self.assertEqual(parsed["prod"]["url"], "https://app.partnership.example")

        # Re-applying identical status/url/mode with a newer timestamp must be idempotent
        same_doc, changed_again = env_up.apply_public_urls_update(
            updated_doc,
            {
                "staging": {
                    "status": "Online",
                    "url": "https://stg-two.trycloudflare.com",
                    "mode": "Quick Tunnel",
                    "updated_at": "2026-12-14 12:05 UTC",
                }
            },
        )
        self.assertFalse(changed_again)
        self.assertIsNone(same_doc)

        # Marking staging Offline preserves dev and prod
        down_doc, down_changed = env_up.apply_public_urls_update(
            updated_doc,
            {
                "staging": {
                    "status": "Offline",
                    "url": "-",
                    "mode": "-",
                    "updated_at": "2026-12-14 13:00 UTC",
                }
            },
        )
        self.assertTrue(down_changed)
        assert down_doc is not None
        parsed_down = env_up.parse_public_urls_table(down_doc)
        self.assertEqual(parsed_down["staging"]["status"], "Offline")
        self.assertEqual(parsed_down["staging"]["url"], "-")
        self.assertEqual(parsed_down["dev"]["status"], "Online")
        self.assertEqual(parsed_down["prod"]["status"], "Online")

    def test_sync_local_public_urls_docs_updates_both_doc_files(self) -> None:
        empty_block = env_up.render_public_urls_block({})
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "docs" / "architecture").mkdir(parents=True)
            (root / "README.md").write_text(f"# README\n{empty_block}\n", encoding="utf-8")
            (root / "docs" / "architecture" / "08-environments-and-deploy.md").write_text(
                f"# Environments\n{empty_block}\n", encoding="utf-8"
            )

            changed = env_up.sync_local_public_urls_docs(
                root,
                {
                    "staging": {
                        "status": "Online",
                        "url": "https://demo-staging.trycloudflare.com",
                        "mode": "Quick Tunnel",
                        "updated_at": "2026-12-14 19:00 UTC",
                    }
                },
            )
            self.assertEqual(changed, ["README.md", "docs/architecture/08-environments-and-deploy.md"])
            self.assertIn("https://demo-staging.trycloudflare.com", (root / "README.md").read_text(encoding="utf-8"))
            self.assertIn(
                "https://demo-staging.trycloudflare.com",
                (root / "docs" / "architecture" / "08-environments-and-deploy.md").read_text(encoding="utf-8"),
            )

    def test_sync_remote_gitlab_public_urls_docs_sends_atomic_skip_ci_commit(self) -> None:
        empty_block = env_up.render_public_urls_block({})
        captured_payload: dict[str, object] = {}

        def fake_run(cmd: list[str], **kwargs: object) -> mock.Mock:
            if cmd[0] == "git":
                return mock.Mock(returncode=0, stdout="https://gitlab.com/wladimir_l_com/partnership.git\n", stderr="")
            if "POST" in cmd:
                captured_payload.update(json.loads(str(kwargs["input"])))
                return mock.Mock(returncode=0, stdout='{"id":"abc123"}', stderr="")
            return mock.Mock(returncode=0, stdout=f"# Doc\n{empty_block}\n", stderr="")

        with (
            mock.patch.object(env_up.subprocess, "run", side_effect=fake_run),
            mock.patch("sys.stdout", new=io.StringIO()),
        ):
            ok = env_up.sync_remote_gitlab_public_urls_docs(
                Path("."),
                {
                    "staging": {
                        "status": "Online",
                        "url": "https://demo-staging.trycloudflare.com",
                        "mode": "Quick Tunnel",
                        "updated_at": "2026-12-14 19:00 UTC",
                    }
                },
            )
        self.assertTrue(ok)
        self.assertEqual(captured_payload["branch"], "main")
        self.assertIn("[skip ci]", str(captured_payload["commit_message"]))
        actions = captured_payload["actions"]
        assert isinstance(actions, list)
        self.assertEqual(
            [a["file_path"] for a in actions],
            ["README.md", "docs/architecture/08-environments-and-deploy.md"],
        )

    def test_sync_remote_gitlab_warns_gracefully_when_offline(self) -> None:
        def fake_run(cmd: list[str], **kwargs: object) -> mock.Mock:
            if cmd[0] == "git":
                return mock.Mock(returncode=0, stdout="https://gitlab.com/wladimir_l_com/partnership.git\n", stderr="")
            return mock.Mock(returncode=1, stdout="", stderr="network unreachable")

        stderr_buf = io.StringIO()
        with (
            mock.patch.object(env_up.subprocess, "run", side_effect=fake_run),
            mock.patch("sys.stderr", new=stderr_buf),
        ):
            ok = env_up.sync_remote_gitlab_public_urls_docs(
                Path("."),
                {
                    "staging": {
                        "status": "Online",
                        "url": "https://demo-staging.trycloudflare.com",
                        "mode": "Quick Tunnel",
                        "updated_at": "2026-12-14 19:00 UTC",
                    }
                },
            )
        self.assertFalse(ok)
        self.assertIn("WARNING:", stderr_buf.getvalue())

    def test_down_respects_no_sync_docs_flag(self) -> None:
        repo_root = Path(env_up.__file__).resolve().parents[2]
        fake_env_file = repo_root / "deploy" / "env" / "staging.env.example"
        with (
            mock.patch.object(env_up, "resolve_env_file", return_value=fake_env_file),
            mock.patch.object(env_up, "load_env_file", return_value={}),
            mock.patch.object(env_up.subprocess, "run", return_value=mock.Mock(returncode=0)),
            mock.patch.object(env_up, "sync_public_urls_docs") as mock_sync,
        ):
            rc = env_up.main(["staging", "down", "--no-sync-docs"])
            self.assertEqual(rc, 0)
            mock_sync.assert_not_called()


if __name__ == "__main__":
    unittest.main()
