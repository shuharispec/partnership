#!/usr/bin/env python3
"""Zero-dependency NuGet vulnerability and FOSS license compliance gate (Python 3 stdlib).

Checks:
  1. `dotnet list <sln> package --vulnerable --include-transitive --format json`
     (fails deterministically since `dotnet list` returns exit code 0 even with CVEs).
  2. Restored `.nuspec` license manifests for all active packages resolved in
     `obj/project.assets.json` against the Partnership FOSS allowlist (ADR-001)
     and explicit commercial/source-available denylist.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path
from typing import Any


SEVERITY_RANK: dict[str, int] = {
    "low": 1,
    "moderate": 2,
    "high": 3,
    "critical": 4,
}

ALLOWED_SPDX_LICENSES: frozenset[str] = frozenset(
    {
        "MIT",
        "Apache-2.0",
        "BSD-2-Clause",
        "BSD-3-Clause",
        "ISC",
        "PostgreSQL",
        "MPL-2.0",
        "Unlicense",
        "CC0-1.0",
        "MS-PL",
        "Zlib",
    }
)

# Minimum major version where previously OSS NuGet packages switched to commercial licenses.
DENYLIST_MIN_MAJOR: dict[str, tuple[int, str]] = {
    "fluentassertions": (8, "Commercial Xceed license starting at v8.0.0"),
    "mediatr": (13, "Commercial license starting at v13.0.0"),
    "masstransit": (9, "Commercial license starting at v9.0.0"),
    "automapper": (15, "Commercial license starting at v15.0.0"),
}

# Trusted legacy license URLs used by permissive OSS NuGet packages predating SPDX metadata.
ALLOWED_LEGACY_LICENSE_URLS: tuple[str, ...] = (
    "https://licenses.nuget.org/mit",
    "https://licenses.nuget.org/apache-2.0",
    "https://licenses.nuget.org/bsd-2-clause",
    "https://licenses.nuget.org/bsd-3-clause",
    "https://licenses.nuget.org/isc",
    "https://licenses.nuget.org/postgresql",
    "https://licenses.nuget.org/mpl-2.0",
    "http://www.apache.org/licenses/license-2.0",
    "https://www.apache.org/licenses/license-2.0",
    "https://opensource.org/licenses/mit",
    "https://opensource.org/licenses/bsd-3-clause",
    "https://opensource.org/licenses/bsd-2-clause",
    "https://raw.githubusercontent.com/dotnet/",
    "https://github.com/dotnet/",
    "https://raw.githubusercontent.com/xunit/xunit/master/license.txt",  # xUnit Apache-2.0 (xunit.abstractions 2.0.3)
    "https://go.microsoft.com/fwlink/?linkid=329770",  # .NET Library License (legacy System.* packages)
    "http://go.microsoft.com/fwlink/?linkid=329770",
    "http://go.microsoft.com/fwlink/?linkid=529443",  # Microsoft .NET Library License
    "https://go.microsoft.com/fwlink/?linkid=529443",
    "https://aka.ms/deprecateLicenseUrl".lower(),
)

LICENSE_FILE_SIGNATURES: tuple[tuple[str, str], ...] = (
    ("The MIT License", "MIT"),
    ("MIT License", "MIT"),
    ("Permission is hereby granted, free of charge", "MIT"),
    ("Apache License", "Apache-2.0"),
    ("PostgreSQL License", "PostgreSQL"),
    ("Redistribution and use in source and binary forms", "BSD"),
    ("Mozilla Public License", "MPL-2.0"),
    ("MICROSOFT SOFTWARE LICENSE TERMS", "Microsoft-.NET-Library"),
)


@dataclass(frozen=True)
class VulnerabilityFinding:
    project: str
    framework: str
    package: str
    version: str
    severity: str
    advisory_url: str


@dataclass(frozen=True)
class LicenseFinding:
    package: str
    version: str
    license_info: str
    allowed: bool
    reason: str


def parse_major_version(version: str) -> int:
    match = re.match(r"^\s*(\d+)", version or "")
    return int(match.group(1)) if match else 0


def check_denylist(package_id: str, version: str) -> str | None:
    rule = DENYLIST_MIN_MAJOR.get(package_id.lower())
    if not rule:
        return None
    min_major, reason = rule
    if parse_major_version(version) >= min_major:
        return f"Prohibited commercial package: {package_id} {version} ({reason})"
    return None


def is_spdx_expression_allowed(expression: str) -> bool:
    """Evaluate simple SPDX expressions containing AND / OR / parentheses."""
    expr = expression.strip()
    if not expr:
        return False

    # Strip wrapping parentheses if they enclose the whole expression
    while expr.startswith("(") and expr.endswith(")"):
        depth = 0
        wraps_all = True
        for idx, ch in enumerate(expr):
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth == 0 and idx < len(expr) - 1:
                    wraps_all = False
                    break
        if wraps_all:
            expr = expr[1:-1].strip()
        else:
            break

    # Split top-level OR first (lower precedence than AND in SPDX)
    or_parts = _split_top_level(expr, "OR")
    if len(or_parts) > 1:
        return any(is_spdx_expression_allowed(part) for part in or_parts)

    and_parts = _split_top_level(expr, "AND")
    if len(and_parts) > 1:
        return all(is_spdx_expression_allowed(part) for part in and_parts)

    token = expr.strip()
    return token in ALLOWED_SPDX_LICENSES


def _split_top_level(expr: str, operator: str) -> list[str]:
    parts: list[str] = []
    depth = 0
    current: list[str] = []
    tokens = re.split(r"(\(|\)|\s+)", expr)
    for tok in tokens:
        if not tok:
            continue
        if tok == "(":
            depth += 1
            current.append(tok)
        elif tok == ")":
            depth -= 1
            current.append(tok)
        elif depth == 0 and tok.upper() == operator:
            parts.append("".join(current).strip())
            current = []
        else:
            current.append(tok)
    if current:
        parts.append("".join(current).strip())
    return parts


def parse_vulnerabilities_json(payload: dict[str, Any], min_severity: str = "low") -> list[VulnerabilityFinding]:
    threshold = SEVERITY_RANK[min_severity.lower()]
    findings: list[VulnerabilityFinding] = []
    for project in payload.get("projects") or []:
        proj_name = Path(project.get("path", "unknown")).name
        for fw in project.get("frameworks") or []:
            fw_name = fw.get("framework", "unknown")
            for bucket in ("topLevelPackages", "transitivePackages"):
                for pkg in fw.get(bucket) or []:
                    pkg_id = pkg.get("id", "unknown")
                    version = pkg.get("resolvedVersion") or pkg.get("requestedVersion") or "unknown"
                    for vuln in pkg.get("vulnerabilities") or []:
                        sev = (vuln.get("severity") or "unknown").strip()
                        rank = SEVERITY_RANK.get(sev.lower(), 99)
                        if rank >= threshold:
                            findings.append(
                                VulnerabilityFinding(
                                    project=proj_name,
                                    framework=fw_name,
                                    package=pkg_id,
                                    version=version,
                                    severity=sev,
                                    advisory_url=vuln.get("advisoryurl") or "",
                                )
                            )
    return findings


def run_dotnet_vulnerability_scan(solution: Path, min_severity: str = "low") -> list[VulnerabilityFinding]:
    cmd = [
        "dotnet",
        "list",
        str(solution),
        "package",
        "--vulnerable",
        "--include-transitive",
        "--format",
        "json",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(
            f"`{' '.join(cmd)}` failed with exit code {proc.returncode}:\n{proc.stderr or proc.stdout}"
        )
    raw = proc.stdout.strip()
    start = raw.find("{")
    if start == -1:
        raise RuntimeError(f"Expected JSON output from dotnet list, got:\n{raw}")
    payload = json.loads(raw[start:])
    return parse_vulnerabilities_json(payload, min_severity=min_severity)


def collect_packages_from_assets(repo_root: Path) -> tuple[dict[tuple[str, str], str], list[Path]]:
    """Collect active (package_id_lower, version) -> display_name and packageFolders from project.assets.json."""
    packages: dict[tuple[str, str], str] = {}
    folders: list[Path] = []
    seen_folders: set[str] = set()

    for assets_file in sorted(repo_root.rglob("project.assets.json")):
        if ".nuget" in assets_file.parts:
            continue
        data = json.loads(assets_file.read_text(encoding="utf-8"))
        for folder in (data.get("packageFolders") or {}).keys():
            norm = str(Path(folder))
            if norm not in seen_folders:
                seen_folders.add(norm)
                folders.append(Path(folder))
        for lib_key, lib_meta in (data.get("libraries") or {}).items():
            if (lib_meta or {}).get("type") != "package":
                continue
            if "/" not in lib_key:
                continue
            pkg_id, version = lib_key.split("/", 1)
            packages[(pkg_id.lower(), version)] = pkg_id

    return packages, folders


def inspect_nuspec_license(package_dir: Path, package_id: str, version: str) -> LicenseFinding:
    denied = check_denylist(package_id, version)
    if denied:
        return LicenseFinding(package_id, version, "DENYLIST", False, denied)

    nuspec_path = package_dir / f"{package_id.lower()}.nuspec"
    if not nuspec_path.is_file():
        candidates = list(package_dir.glob("*.nuspec"))
        if not candidates:
            return LicenseFinding(package_id, version, "MISSING", False, f".nuspec not found in {package_dir}")
        nuspec_path = candidates[0]

    root = ET.parse(nuspec_path).getroot()
    ns = ""
    if root.tag.startswith("{"):
        ns = root.tag.split("}")[0] + "}"
    metadata = root.find(f"{ns}metadata")
    if metadata is None:
        return LicenseFinding(package_id, version, "UNKNOWN", False, "Missing <metadata> in .nuspec")

    license_el = metadata.find(f"{ns}license")
    if license_el is not None:
        lic_type = (license_el.attrib.get("type") or "").strip().lower()
        lic_val = (license_el.text or "").strip()
        if lic_type == "expression":
            allowed = is_spdx_expression_allowed(lic_val)
            reason = "SPDX allowlist match" if allowed else f"SPDX license '{lic_val}' is not in FOSS allowlist"
            return LicenseFinding(package_id, version, lic_val, allowed, reason)
        if lic_type == "file":
            lic_file = package_dir / lic_val
            if lic_file.is_file():
                text = lic_file.read_text(encoding="utf-8", errors="ignore")[:4000]
                for signature, label in LICENSE_FILE_SIGNATURES:
                    if signature.lower() in text.lower():
                        return LicenseFinding(package_id, version, f"file:{lic_val} ({label})", True, f"Matched {label} in bundled license file")
            return LicenseFinding(package_id, version, f"file:{lic_val}", False, f"Could not verify permissive license in bundled file '{lic_val}'")

    license_url_el = metadata.find(f"{ns}licenseUrl")
    if license_url_el is not None and (license_url_el.text or "").strip():
        url = license_url_el.text.strip()
        lower_url = url.lower()
        if any(lower_url.startswith(prefix) for prefix in ALLOWED_LEGACY_LICENSE_URLS):
            return LicenseFinding(package_id, version, url, True, "Approved legacy OSS licenseUrl")
        return LicenseFinding(package_id, version, url, False, f"Unapproved licenseUrl '{url}'")

    return LicenseFinding(package_id, version, "NONE", False, "No license metadata declared in .nuspec")


def audit_solution_licenses(repo_root: Path, packages_dir: Path | None = None) -> list[LicenseFinding]:
    packages, asset_folders = collect_packages_from_assets(repo_root)
    if not packages:
        raise RuntimeError("No restored packages found in obj/project.assets.json. Run `dotnet restore` first.")

    search_roots: list[Path] = []
    if packages_dir is not None:
        search_roots.append(packages_dir)
    env_dir = os.environ.get("NUGET_PACKAGES")
    if env_dir:
        search_roots.append(Path(env_dir))
    search_roots.extend(asset_folders)
    search_roots.append(Path.home() / ".nuget" / "packages")

    findings: list[LicenseFinding] = []
    for (pkg_lower, version), pkg_display in sorted(packages.items()):
        pkg_path: Path | None = None
        for root in search_roots:
            candidate = root / pkg_lower / version
            if candidate.is_dir():
                pkg_path = candidate
                break
        if pkg_path is None:
            findings.append(
                LicenseFinding(
                    pkg_display,
                    version,
                    "NOT_CACHED",
                    False,
                    f"Package directory '{pkg_lower}/{version}' not found in NuGet cache",
                )
            )
            continue
        findings.append(inspect_nuspec_license(pkg_path, pkg_display, version))

    return findings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Partnership CI NuGet vulnerability & FOSS license gate.")
    parser.add_argument("--solution", default="Partnership.sln", help="Path to .sln file")
    parser.add_argument("--repo-root", default=".", help="Repository root containing obj/project.assets.json")
    parser.add_argument("--packages-dir", default=None, help="Optional NuGet packages cache directory")
    parser.add_argument(
        "--vuln-json",
        default=None,
        help="Optional pre-generated JSON file from `dotnet list package --vulnerable --format json`",
    )
    parser.add_argument(
        "--min-severity",
        default="low",
        choices=tuple(SEVERITY_RANK.keys()),
        help="Minimum vulnerability severity that fails the gate (default: low)",
    )
    parser.add_argument("--skip-vulns", action="store_true", help="Skip dotnet vulnerability scan")
    parser.add_argument("--skip-licenses", action="store_true", help="Skip FOSS license audit")
    args = parser.parse_args(argv)

    repo_root = Path(args.repo_root).resolve()
    solution = Path(args.solution)
    if not solution.is_absolute():
        solution = repo_root / solution
    packages_dir = Path(args.packages_dir).resolve() if args.packages_dir else None

    exit_code = 0

    if not args.skip_vulns:
        print(f"==> [1/2] Checking NuGet vulnerabilities (min severity: {args.min_severity})...")
        if args.vuln_json:
            raw = Path(args.vuln_json).read_text(encoding="utf-8").strip()
            start = raw.find("{")
            if start == -1:
                raise RuntimeError(f"Expected JSON in {args.vuln_json}")
            vulns = parse_vulnerabilities_json(json.loads(raw[start:]), min_severity=args.min_severity)
        else:
            vulns = run_dotnet_vulnerability_scan(solution, min_severity=args.min_severity)
        if vulns:
            print(f"FAILED: Found {len(vulns)} vulnerable package(s):")
            for v in vulns:
                print(f"  - [{v.severity}] {v.package} {v.version} ({v.project} / {v.framework}) {v.advisory_url}")
            exit_code = 1
        else:
            print("OK: Zero vulnerable NuGet packages detected.")

    if not args.skip_licenses:
        print("==> [2/2] Checking FOSS license allowlist & commercial denylist...")
        findings = audit_solution_licenses(repo_root, packages_dir=packages_dir)
        violations = [f for f in findings if not f.allowed]
        print(f"Audited {len(findings)} active NuGet packages.")
        if violations:
            print(f"FAILED: Found {len(violations)} license compliance violation(s):")
            for v in violations:
                print(f"  - {v.package} {v.version} | {v.license_info} | {v.reason}")
            exit_code = 1
        else:
            print("OK: All active NuGet packages comply with ADR-001 FOSS license policy.")

    return exit_code


if __name__ == "__main__":
    sys.exit(main())
