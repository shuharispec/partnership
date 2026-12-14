from __future__ import annotations

import io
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


if __name__ == "__main__":
    unittest.main()
