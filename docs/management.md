# Management, Licensing & CI/CD Governance

> **Parent:** [architecture.md](../architecture.md) · **Related:** [ADR-001](./adr/001-foss-stack-and-license-policy.md), [ADR-004](./adr/004-environments-and-promotion-strategy.md), [ADR-005](./adr/005-gitlab-ci-cd-alignment.md), [containers-infra.md](./containers-infra.md), [delivery-process.md](./delivery-process.md)

This document defines repository management, open-source license compliance, dependency hygiene, and automated CI/CD pipelines for keeping **Partnership** safe and effortless as a public repository.

---

## 1. Public Repository License & Compliance Policy

* **Project License:** **MIT License** (root `LICENSE` file).
* **Dependency License Allowlist:** Only permissive open-source licenses are allowed:
  * `MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `PostgreSQL`, `MPL-2.0`, `Unlicense` / `Public Domain`.
* **Explicitly Prohibited:**
  * Proprietary runtime dependencies (e.g., `SQL Server`, closed-source cloud SDKs requiring paid accounts).
  * Commercial/source-available NuGet packages that restrict commercial or enterprise reuse (e.g., `FluentAssertions` v8+, commercial `MediatR` / `MassTransit` tiers).
* **Automated License Audit:** CI runs a NuGet/npm license check (e.g., `dotnet-project-licenses` or `license-checker`) to prevent accidental introduction of non-compliant packages.

---

## 2. CI/CD Pipelines (GitLab CI — Free Tier)

Per [ADR-005](./adr/005-gitlab-ci-cd-alignment.md), all pipelines run natively in **`.gitlab-ci.yml`** on GitLab Free (`wladimir_l_com/partnership`):

```mermaid
flowchart LR
    MR["Push / Merge Request"] --> SYNC["kanban:sync<br/>(Branch/MR/Tag -> Board)"]
    SYNC --> BUILD["Build & Format Check<br/>(dotnet build · ng build)"]
    BUILD --> TEST["Unit + Integration Tests<br/>(xUnit + Testcontainers)"]
    TEST --> SEC["License & Security Scan<br/>(dotnet list --vulnerable)"]
    SEC --> DOCKER["Docker Image Build<br/>(Verify Multi-stage Dockerfile)"]
    DOCKER --> E2E["Playwright E2E<br/>(Phase 4)"]
```

| Pipeline Stage / Job | Trigger | Responsibilities |
| :--- | :--- | :--- |
| `kanban:sync` | `refin/*`, `proto/*`, `feature\|fix\|chore/*`, MRs, `main`, SemVer tags | Automatically synchronizes the 17-stage GitLab Kanban board (`scripts/ci/sync_kanban.py`) |
| `build` & `test` | MR & push to `main` | Restore, build, unit tests (`xUnit`), integration tests (`Testcontainers`), vulnerability & license audit |
| `e2e` | MR & push to `main` (Phase 4) | Spin up `docker compose up -d`, wait for `/health/ready`, run Playwright suite |
| `release` | Git tag `v*.*.*` / `v*.*.*-rc.*` | Publish immutable container images to **GitLab Container Registry (`registry.gitlab.com`)** + create GitLab Release |

---

## 3. Dependency & Security Hygiene

* **Dependency Updates:** Scheduled GitLab CI check (or Renovate OSS) flags outdated NuGet, npm, and Docker base images.
* **Secret Hygiene:** Local credentials live in gitignored `.env`; CI secrets (such as optional masked `KANBAN_BOT_TOKEN`) are configured in **GitLab → Settings → CI/CD → Variables**.
* **Zero Required Secrets for Core CI:** Contributors and forks can run build, unit tests, and vulnerability scans with zero external cloud credentials.

---

## 4. Versioning & Issue Management

* **Semantic Versioning (`SemVer`):** `vMAJOR.MINOR.PATCH` tags aligned with milestones (e.g., `v0.1.0` Phase 1, `v0.2.0` Phase 2, `v0.3.0` Phase 3, `v1.0.0` Phase 4).
* **Changelog:** Maintained in `CHANGELOG.md` using [Keep a Changelog](https://keepachangelog.com/) format.
* **GitLab Issues & Templates:** Standardized templates in `.gitlab/issue_templates/` (`Feature.md`, `Bug.md`, `Chore.md`) feeding the 17-stage Kanban board ([delivery-process.md](./delivery-process.md)).

---

## 5. Environment Promotion & Release Gates

Code promotes sequentially through **`Dev` → `Staging` → `PreProd` → `Prod`** (see [containers-infra.md](./containers-infra.md#3-deployment-environments-dev-staging-preprod-prod) and [ADR-004](./adr/004-environments-and-promotion-strategy.md)):

| Promotion Step | Git Trigger | Mandatory Automated & Manual Gates | Kanban Transition |
| :--- | :--- | :--- | :--- |
| **→ `Local` (Dev Work)** | Push `feature/<id>-<slug>` + Open MR | Local build, unit/E2E tests, CI MR validation | `DevBacklog` → `Development` |
| **→ `Dev` (QA Ready)** | Merge MR to `main` (`deploy:dev`) | Full CI + immutable image `:dev` deployed for QA | `Development` → `QABacklog` → `QA` → `Done` |
| **→ `Staging`** | Manual `deploy:staging` on `main` | Retags `:dev` SHA to `:staging` for UAT | `Done` → `StagingBacklog` → `StagingValidation` → `StagingValidated` |
| **→ `PreProd`** | Pre-release tag `vX.Y.Z-rc.N` | Same immutable image promoted; Playwright E2E smoke suite + release checklist | `PreProdBacklog` → `PreProdValidation` → `PreProdValidated` |
| **→ `Prod`** | Final SemVer tag `vX.Y.Z` | `PreProdValidated` sign-off; publish container image + release notes; rollback tag retained | `PreProdValidated` → `Closed` |
