#!/usr/bin/env python3
"""Unit tests for Partnership CI vulnerability & FOSS license compliance gate."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_compliance  # noqa: E402


class TestCheckCompliance(unittest.TestCase):
    def test_spdx_expression_evaluation(self) -> None:
        self.assertTrue(check_compliance.is_spdx_expression_allowed("MIT"))
        self.assertTrue(check_compliance.is_spdx_expression_allowed("Apache-2.0"))
        self.assertTrue(check_compliance.is_spdx_expression_allowed("(MIT OR Apache-2.0)"))
        self.assertTrue(check_compliance.is_spdx_expression_allowed("MIT AND BSD-3-Clause"))
        self.assertTrue(check_compliance.is_spdx_expression_allowed("(GPL-3.0-only OR MIT)"))
        self.assertFalse(check_compliance.is_spdx_expression_allowed("GPL-3.0-only"))
        self.assertFalse(check_compliance.is_spdx_expression_allowed("MIT AND Proprietary"))

    def test_commercial_denylist(self) -> None:
        self.assertIsNotNone(check_compliance.check_denylist("FluentAssertions", "8.0.0"))
        self.assertIsNone(check_compliance.check_denylist("FluentAssertions", "7.0.0"))
        self.assertIsNotNone(check_compliance.check_denylist("MediatR", "13.1.0"))
        self.assertIsNone(check_compliance.check_denylist("Shouldly", "4.2.1"))

    def test_parse_vulnerabilities_json_respects_min_severity(self) -> None:
        sample = {
            "projects": [
                {
                    "path": "src/Partnership.Api/Partnership.Api.csproj",
                    "frameworks": [
                        {
                            "framework": "net8.0",
                            "topLevelPackages": [
                                {
                                    "id": "Example.Pkg",
                                    "resolvedVersion": "1.0.0",
                                    "vulnerabilities": [
                                        {"severity": "Low", "advisoryurl": "https://example.test/low"},
                                        {"severity": "High", "advisoryurl": "https://example.test/high"},
                                    ],
                                }
                            ],
                            "transitivePackages": [],
                        }
                    ],
                }
            ]
        }

        all_vulns = check_compliance.parse_vulnerabilities_json(sample, min_severity="low")
        self.assertEqual(len(all_vulns), 2)

        high_only = check_compliance.parse_vulnerabilities_json(sample, min_severity="high")
        self.assertEqual(len(high_only), 1)
        self.assertEqual(high_only[0].severity, "High")

    def test_inspect_nuspec_expression_and_denylist(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pkg_dir = Path(tmp)
            (pkg_dir / "shouldly.nuspec").write_text(
                '<?xml version="1.0"?>'
                '<package xmlns="http://schemas.microsoft.com/packaging/2013/05/nuspec.xsd">'
                "<metadata><id>Shouldly</id><version>4.2.1</version>"
                '<license type="expression">BSD-2-Clause</license>'
                "</metadata></package>",
                encoding="utf-8",
            )
            ok = check_compliance.inspect_nuspec_license(pkg_dir, "Shouldly", "4.2.1")
            self.assertTrue(ok.allowed)

            (pkg_dir / "gplpkg.nuspec").write_text(
                '<?xml version="1.0"?>'
                '<package xmlns="http://schemas.microsoft.com/packaging/2013/05/nuspec.xsd">'
                "<metadata><id>GplPkg</id><version>1.0.0</version>"
                '<license type="expression">AGPL-3.0-only</license>'
                "</metadata></package>",
                encoding="utf-8",
            )
            bad = check_compliance.inspect_nuspec_license(pkg_dir, "GplPkg", "1.0.0")
            self.assertFalse(bad.allowed)

            denied = check_compliance.inspect_nuspec_license(pkg_dir, "FluentAssertions", "8.2.0")
            self.assertFalse(denied.allowed)
            self.assertIn("Prohibited commercial package", denied.reason)


if __name__ == "__main__":
    unittest.main()
