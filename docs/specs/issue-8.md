---
issue: 8
title: "Phase 1: Automated CI Pipeline (Build, Test, License & Vulnerability Scan + Environment Promotion)"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #8 — Phase 1: Automated CI Pipeline & Environment Promotion Flow

> **Issue:** [#8](https://gitlab.com/wladimir_l_com/partnership/-/work_items/8) · **Related:** [PLAN.md](../../PLAN.md), [ADR-001](../adr/001-foss-stack-and-license-policy.md), [ADR-004](../adr/004-environments-and-promotion-strategy.md), [ADR-005](../adr/005-gitlab-ci-cd-alignment.md), [management.md](../management.md)

---

## 1. Goal & Scope

Configure a production-style, zero-secret **GitLab CI** pipeline (`.gitlab-ci.yml`) for **Partnership** that:
1. Preserves and modularizes Kanban synchronization via `include: local: '/.gitlab/kanban-sync.yml'` (`stage: .pre`).
2. Runs automated `.NET 8` **restore, build (`TreatWarningsAsErrors=true`), unit tests (with GitLab MR JUnit reporting), NuGet vulnerability scanning, and FOSS license compliance verification**.
3. Models the **four-environment promotion topology** (`Dev` → `Staging` → `PreProd` → `Prod`) aligned with the 17-stage Kanban board **including an urgent fast-lane (`hotfix/*`) directly to `PreProd`**, backed by GitLab Environments and updated `ADR-004` + `sync_kanban.py`.

### In Scope
1. **Modular Kanban Sync Include (`/.gitlab/kanban-sync.yml`):**
   - Extract `kanban:sync` out of `.gitlab-ci.yml` into `.gitlab/kanban-sync.yml` running in `stage: .pre` (matching `bootstrap_repo.py` convention).
   - Reference it via `include: local: '/.gitlab/kanban-sync.yml'` in `.gitlab-ci.yml`.
2. **Core CI Stages (`build`, `test`, `compliance`):**
   - Uses official `mcr.microsoft.com/dotnet/sdk:8.0` image with NuGet package cache keyed on `Directory.Packages.props` to preserve GitLab Free compute minutes (`400 min/month`).
   - `build`: `dotnet restore --packages .nuget/packages` + `dotnet build --no-restore --configuration Release`.
   - `test`: `dotnet test --no-build --configuration Release` producing JUnit XML (`artifacts: reports: junit`) for native GitLab Merge Request test summaries, plus `python3 -m unittest` for `scripts/ci/` unit tests.
   - `compliance`: Zero-dependency Python stdlib script (`scripts/ci/check_compliance.py` + `scripts/ci/test_check_compliance.py`) that:
     - Runs `dotnet list package --vulnerable --include-transitive --format json` and deterministically fails the job when vulnerable packages are detected (solving the `.NET CLI` exit-code `0` pitfall).
     - Inspects restored `.nuspec` manifests in `.nuget/packages` against the **FOSS License Allowlist** (`MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `PostgreSQL`, `MPL-2.0`, `Unlicense`) and **Commercial Denylist** (e.g., `FluentAssertions >= 8.0.0`, commercial `MediatR`/`MassTransit` tiers).
   - **Zero external cloud secrets** required for all core CI jobs so forks and contributors pass out of the box.
3. **Four-Environment Promotion Flow (Hybrid Trunk + `hotfix/*` Fast-Lane + GitLab Environments):**
   - **`Dev` (`environment: name: dev`):** Triggered **automatically after merge to `main`** (upon completion of `Development` / MR merge) once `build`, `test`, and `compliance` are green.
   - **`Staging` (`environment: name: staging`):** Manual promotion gate (`when: manual`) on `main` for new features or batches of stories requiring extended homologation (`StagingBacklog` → `StagingValidation` → `StagingValidated`).
   - **`PreProd` (`environment: name: preprod`):** Dual entry:
     - *Standard path:* Release-candidate tag `vX.Y.Z-rc.N` promotes `StagingValidated` items (`StagingValidated` → `PreProdBacklog`).
     - *Urgent / Fast-Lane path:* `hotfix/<id>-*` branch cut from the latest production tag (`vX.Y.Z`) runs full CI (`build` + `test` + `compliance`) and promotes **directly to `PreProd`** (`PreProdBacklog`), bypassing `Staging` so unfinished features in `Staging` are never leaked; back-merged to `main` afterward.
   - **`Prod` (`environment: name: production`):** Final SemVer tag `vX.Y.Z` promotes all `PreProdValidated` items to `Prod` and closes them (`Closed`).
   - *Phase 1 Scope for Environment Jobs:* In Phase 1, `deploy:dev`, `deploy:staging`, `deploy:preprod`, and `deploy:prod` operate as verified **promotion gates** registering GitLab Environments and validating release metadata; real Docker image build/push and container deployment commands plug into these exact jobs in Phases 4–5 without changing pipeline topology.
4. **ADR-004 & Kanban Sync Alignment:**
   - Update [docs/adr/004-environments-and-promotion-strategy.md](../adr/004-environments-and-promotion-strategy.md) to reflect post-merge `Dev`, feature-batch `Staging`, dual-entry `PreProd` (validated `Staging` + urgent `hotfix/*` fast-lane), and `PreProdValidated` → `Prod`.
   - Update `scripts/ci/sync_kanban.py` and `scripts/ci/test_sync_kanban.py` to support the `hotfix/<id>-*` branch prefix (push → `Development`, ready MR → `QABacklog`, merge/hotfix promotion → `PreProdBacklog` directly, bypassing `StagingBacklog`).

### Out of Scope (Tracked in Later Phases)
- Multi-stage `Dockerfile` build and GitLab Container Registry push (Phase 4).
- `Testcontainers` integration tests and Angular / `Playwright` E2E CI jobs (Phases 3–4).
- Live cloud/VPS hosting deployment targets (Phase 5).

---

## 2. Target File Structure

```text
PartnerShip/
├── .gitlab/
│   └── kanban-sync.yml                        # Extracted Kanban sync job in `stage: .pre` (incl. `hotfix/*` rule)
├── .gitlab-ci.yml                             # Modular pipeline: include kanban-sync + build, test, compliance, dev/staging/preprod/prod
├── docs/
│   ├── adr/
│   │   └── 004-environments-and-promotion-strategy.md  # Updated with post-merge Dev & hotfix -> PreProd fast-lane
│   └── specs/
│       └── issue-8.md                         # This specification
└── scripts/
    └── ci/
        ├── check_compliance.py                # Zero-dependency NuGet vulnerability + FOSS license allowlist/denylist checker
        ├── test_check_compliance.py           # Unit tests for compliance checker
        ├── sync_kanban.py                     # Updated to support `hotfix/<id>-*` -> PreProdBacklog fast-lane
        └── test_sync_kanban.py                # Expanded unit tests covering `hotfix/*` transitions
```

---

## 3. Pipeline Topology & Environment Rules

```mermaid
flowchart LR
    PRE[".pre: kanban:sync"] --> B["build<br/>(dotnet restore + build)"]
    B --> T["test<br/>(dotnet test + JUnit + ci-scripts tests)"]
    B --> C["compliance<br/>(vulnerable JSON + FOSS .nuspec allowlist)"]
    T --> DEV["deploy:dev<br/>(auto on main merge)"]
    C --> DEV
    DEV -->|"manual (features / UAT batch)"| STG["deploy:staging<br/>(Staging)"]
    STG -->|"tag vX.Y.Z-rc.N"| PREPROD["deploy:preprod<br/>(PreProd)"]
    C -->|"hotfix/* urgent fast-lane"| PREPROD
    PREPROD -->|"tag vX.Y.Z"| PROD["deploy:prod<br/>(Prod)"]
```

| Stage / Job | Trigger Rules | Environment | Purpose |
| :--- | :--- | :--- | :--- |
| `.pre` / `kanban:sync` | MRs, `main`, `refin\|proto\|feature\|fix\|chore\|hotfix/*`, SemVer tags | — | Syncs 17-stage Kanban board (`allow_failure: true`, optional `KANBAN_BOT_TOKEN`) |
| `build` / `dotnet:build` | MRs, `main`, `hotfix/*`, SemVer tags | — | `dotnet restore` + `dotnet build --no-restore -c Release` (0 warnings) |
| `test` / `dotnet:test` | MRs, `main`, `hotfix/*`, SemVer tags | — | `dotnet test --no-build -c Release` + JUnit XML report in MR UI |
| `test` / `ci:scripts-test` | MRs, `main`, `hotfix/*`, SemVer tags | — | `python3 -m unittest discover -s scripts/ci -p "test_*.py"` |
| `compliance` / `dotnet:compliance` | MRs, `main`, `hotfix/*`, SemVer tags | — | `check_compliance.py` (NuGet vulnerabilities + FOSS allowlist & commercial denylist) |
| `deploy-dev` / `deploy:dev` | Push/merge on `main` (auto) | `dev` | Post-merge `Dev` environment promotion gate |
| `deploy-staging` / `deploy:staging` | Push/merge on `main` (`when: manual`) | `staging` | Manual promotion of features / batches into `Staging` homologation |
| `deploy-preprod` / `deploy:preprod` | Tag `vX.Y.Z-rc.N` (auto) **or** `hotfix/*` (`when: manual`) | `preprod` | Dual-entry `PreProd` promotion (`StagingValidated` or urgent `hotfix/*` fast-lane) |
| `deploy-prod` / `deploy:prod` | Final tag `vX.Y.Z` (auto / protected) | `production` | Promotes all `PreProdValidated` items to `Prod` (`Closed`) |

> **Pipeline Deduplication:** Use top-level `workflow: rules:` so branch pushes with an open MR do not spawn duplicate branch + MR pipelines (protecting the 400 min/month GitLab Free quota).

---

## 4. Compliance Script Contract (`scripts/ci/check_compliance.py`)

1. **Vulnerability Check:**
   - Parses JSON output from `dotnet list Partnership.sln package --vulnerable --include-transitive --format json`.
   - Fails with non-zero exit code and tabular summary if any direct or transitive package reports a vulnerability at or above `--min-severity` (default: `Low`, i.e., fail on any known CVE).
2. **FOSS License Allowlist & Commercial Denylist:**
   - Reads `.nuspec` XML files from the restored `.nuget/packages` directory for all packages referenced by `Partnership.sln` (resolved from `project.assets.json` so only active solution dependencies are audited).
   - Accepts SPDX expressions whose components are all in the allowlist:
     `MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `PostgreSQL`, `MPL-2.0`, `Unlicense`, `CC0-1.0`, `MS-PL` (or legacy Microsoft `.NET` OSS `licenseUrl` mappings such as `dotnet_library_license.htm` / `dotnetfoundation.org` / `licenses.nuget.org`).
   - Explicitly rejects commercial/source-available traps via denylist rules (e.g., `FluentAssertions` `>= 8.0.0`, `MediatR` `>= 13.0.0`, `MassTransit` `>= 9.0.0`).
   - Prints a clean compliance summary table (package, version, license, status) and exits non-zero on any violation.

---

## 5. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | `.gitlab-ci.yml` follows ADR-005 and preserves `/.gitlab/kanban-sync.yml` | `.gitlab/kanban-sync.yml` exists (`stage: .pre`) and `.gitlab-ci.yml` includes it via `include: local: '/.gitlab/kanban-sync.yml'` |
| 2 | Restore, build, and test run cleanly with zero warnings | `dotnet restore --packages .nuget/packages`, `dotnet build --no-restore -c Release`, `dotnet test --no-build -c Release` all exit `0` |
| 3 | Vulnerability & FOSS license audit runs deterministically | `python scripts/ci/check_compliance.py` passes on current packages; `python -m unittest discover -s scripts/ci -p "test_*.py"` passes all unit tests (including simulated CVE & prohibited license failure cases) |
| 4 | Zero external cloud secrets required | All `.NET` build/test/compliance/environment gate jobs execute without any CI secret variables |
| 5 | Four-environment flow & urgent `hotfix/*` fast-lane aligned | `ADR-004` updated; `sync_kanban.py` + `test_sync_kanban.py` handle `hotfix/<id>-*` → `PreProdBacklog` directly; GitLab Environments (`dev`, `staging`, `preprod`, `production`) defined in `.gitlab-ci.yml` |
| 6 | Live GitLab CI pipeline green | Push MR on `chore/8-automated-ci-pipeline` and verify GitLab CI pipeline passes all stages green; verify on `main` after merge |

---

## 6. Handoff Readiness

- **Needs Prototype?** `false` (CI/CD pipeline & governance chore; no UI).
- **Next Stage on Approval:** Commit & merge `refin/8-automated-ci-pipeline` → `main` (transitions `#8` from `Refin` → `DevBacklog`), then implement on `chore/8-automated-ci-pipeline`.
