---
issue: 17
title: "Phase 1.5 (Infra Bridge): Containerize API, GitLab Container Registry & 4 Docker Environments Wired to CI"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #17 — Containerize API, GitLab Container Registry & 4 Docker Environments Wired to CI

> **Issue:** [#17](https://gitlab.com/wladimir_l_com/partnership/-/work_items/17) · **Related:** [PLAN.md](../../PLAN.md), [Spec #8](./issue-8.md), [ADR-002](../adr/002-postgres-and-low-ram-containers.md), [ADR-004](../adr/004-environments-and-promotion-strategy.md), [ADR-005](../adr/005-gitlab-ci-cd-alignment.md), [containers-infra.md](../containers-infra.md)

---

## 1. Goal & Scope

Close the gap between the Phase 1 CI pipeline (`#8`) and real runnable environments by containerizing `Partnership.Api`, publishing immutable container images to **GitLab Container Registry** (`registry.gitlab.com/wladimir_l_com/partnership/api`), and wiring **four isolated Docker Compose environments (`Dev`, `Staging`, `PreProd`, `Prod`)** directly to our GitLab CI promotion flow (*Build-Once, Promote-Everywhere* at `$0`).

### In Scope
1. **Multi-Stage Non-Root `Dockerfile` (`src/Partnership.Api/Dockerfile` + root `.dockerignore`):**
   - Build stage: `mcr.microsoft.com/dotnet/sdk:8.0` restoring via `Directory.Build.props` + `Directory.Packages.props` + `src/Partnership.Api/Partnership.Api.csproj`.
   - Runtime stage: `mcr.microsoft.com/dotnet/aspnet:8.0-alpine` running as the built-in non-root `app` user (`USER $APP_UID`), listening on `http://+:8080`, with `curl` or `wget` health check against `/health/live`.
2. **Container-Ready API Startup Adjustments (`src/Partnership.Api/Program.cs`):**
   - Add opt-in flag `Database__ApplyMigrationsOnStartup` (`bool`, default `false` in code): when `true`, runs `dbContext.Database.MigrateAsync()` inside a startup scope so freshly provisioned container databases (`dev`, `staging`, `preprod`) boot ready immediately.
   - Enable OpenAPI (`/openapi/v1.json`) and Scalar UI (`/scalar`) in **`Development` and `Staging`** (`app.Environment.IsDevelopment() || app.Environment.IsStaging()`), keeping them strictly disabled in `PreProd` and `Production`.
3. **GitLab CI Container Build & Immutable Promotion (`.gitlab-ci.yml`):**
   - Uses `docker:27` + `docker:27-dind` with built-in GitLab Registry credentials (`$CI_REGISTRY`, `$CI_REGISTRY_USER`, `$CI_REGISTRY_PASSWORD` — **zero custom secrets required**).
   - `docker:build-verify` (on MRs): verifies `docker build` succeeds cleanly without pushing.
   - `docker:publish` (on `main`, `hotfix/*`, and SemVer tags): builds once and pushes `$CI_REGISTRY_IMAGE/api:sha-$CI_COMMIT_SHORT_SHA`.
   - True **Build-Once, Promote-Everywhere** via OCI manifest retagging (`docker buildx imagetools create`) inside the 4 environment jobs (zero rebuilds):
     - `deploy:dev` (auto on `main`): promotes `sha-<short>` → `:dev`
     - `deploy:staging` (manual on `main`): promotes `sha-<short>` → `:staging`
     - `deploy:preprod` (auto on `vX.Y.Z-rc.N` OR manual on `hotfix/*`): promotes `sha-<short>` → `:preprod` (and `:<tag>` when tagged)
     - `deploy:prod` (auto on `vX.Y.Z`): promotes `sha-<short>` → `:prod`, `:vX.Y.Z`, and `:latest`
4. **4 Isolated Docker Compose Environments (`docker-compose.yml` + `deploy/env/*.env.example` + `scripts/deploy/env_up.py`):**
   - Extend `docker-compose.yml` to include both `postgres` (`postgres:16-alpine`, `mem_limit: 256m`) and `api` (`image: ${API_IMAGE:-partnership-api:local}`, `build:` fallback, `mem_limit: 192m`, healthcheck on `/health/live`, `depends_on: postgres: condition: service_healthy`).
   - Remove hardcoded `container_name:` so multiple isolated stacks (`-p partnership-dev`, `-p partnership-staging`, `-p partnership-preprod`, `-p partnership-prod`) can run concurrently without name collisions.
   - Provide 4 environment templates under `deploy/env/`:
     - `dev.env.example` (`ASPNETCORE_ENVIRONMENT=Development`, API `:8081`, PG `:5433`, DB `partnership_dev`, `ApplyMigrationsOnStartup=true`)
     - `staging.env.example` (`ASPNETCORE_ENVIRONMENT=Staging`, API `:8082`, PG `:5434`, DB `partnership_staging`, `ApplyMigrationsOnStartup=true`)
     - `preprod.env.example` (`ASPNETCORE_ENVIRONMENT=PreProd`, API `:8083`, PG `:5435`, DB `partnership_preprod`, `ApplyMigrationsOnStartup=true`)
     - `prod.env.example` (`ASPNETCORE_ENVIRONMENT=Production`, API `:8084`, PG `:5436`, DB `partnership_prod`, `ApplyMigrationsOnStartup=false`)
   - Provide `scripts/deploy/env_up.py` (Python 3 stdlib) to boot, update, check `/health/ready`, or tear down any environment (`dev | staging | preprod | prod`) using either the local build or the promoted GitLab Container Registry tag.
5. **Documentation Update (`docs/containers-infra.md`):**
   - Document the 4-environment port/database matrix, `env_up.py` usage, and Registry image tags (`dev`, `staging`, `preprod`, `prod`, `sha-<commit>`, `vX.Y.Z`).

### Out of Scope (Tracked in Later Phases)
- Angular `web` container (`nginx:alpine`) — Phase 3 (`#15`).
- `RabbitMQ`, `.NET Aspire Dashboard`, and `Ollama` Compose profiles — Phases 4–5.
- Cloud PaaS / VPS live SSH deployment triggers — Phase 5.

---

## 2. Target File Structure

```text
PartnerShip/
├── .dockerignore
├── .gitlab-ci.yml                             # Add docker:build-verify, docker:publish, and OCI retag promotion in deploy:*
├── docker-compose.yml                         # Parameterized `postgres` + `api` (no hardcoded container_name)
├── deploy/
│   └── env/
│       ├── dev.env.example
│       ├── staging.env.example
│       ├── preprod.env.example
│       └── prod.env.example
├── docs/
│   ├── containers-infra.md                    # Updated with 4-env port/DB matrix & Registry promotion commands
│   └── specs/
│       └── issue-17.md                        # This specification
├── scripts/
│   └── deploy/
│       └── env_up.py                          # Cross-platform helper to up/down/status any of the 4 Docker environments
└── src/
    └── Partnership.Api/
        ├── Dockerfile                         # Multi-stage non-root .NET 8 Alpine Dockerfile
        └── Program.cs                         # Opt-in `Database__ApplyMigrationsOnStartup` + OpenAPI/Scalar in Dev & Staging
```

---

## 3. Environment Isolation Matrix

| Environment | Compose Project | `ASPNETCORE_ENVIRONMENT` | API Port | Postgres Port | Database | Registry Tag | OpenAPI/Scalar | Auto-Migrate |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- | :---: | :---: |
| **`dev`** | `partnership-dev` | `Development` | `8081` | `5433` | `partnership_dev` | `:dev` | Enabled | `true` |
| **`staging`** | `partnership-staging` | `Staging` | `8082` | `5434` | `partnership_staging` | `:staging` | Enabled | `true` |
| **`preprod`** | `partnership-preprod` | `PreProd` | `8083` | `5435` | `partnership_preprod` | `:preprod` | Disabled | `true` |
| **`prod`** | `partnership-prod` | `Production` | `8084` | `5436` | `partnership_prod` | `:prod` / `:vX.Y.Z` | Disabled | `false` |

---

## 4. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | Multi-stage non-root `Dockerfile` builds cleanly | `docker build -f src/Partnership.Api/Dockerfile -t partnership-api:local .` exits `0`; container runs as non-root `app` user |
| 2 | Isolated environments boot and pass health checks | `python scripts/deploy/env_up.py dev --build` boots `partnership-dev`; `GET http://localhost:8081/health/live` and `/health/ready` return `200 OK`; `GET /openapi/v1.json` returns `200 OK` |
| 3 | Environment parity verified (`PreProd` hides OpenAPI) | `python scripts/deploy/env_up.py preprod` boots isolated `partnership-preprod` on `:8083`; `/health/ready` returns `200 OK`, `/openapi/v1.json` returns `404` |
| 4 | GitLab CI builds and publishes immutable image to Registry | MR pipeline passes `docker:build-verify`; `main` pipeline publishes `registry.gitlab.com/wladimir_l_com/partnership/api:sha-<short>` and retags `:dev` in `deploy:dev` |
| 5 | Existing unit tests & compliance checks stay green | `dotnet build -c Release`, `dotnet test`, `check_compliance.py`, and `scripts/ci` tests all pass with zero regressions |

---

## 5. Handoff Readiness

- **Needs Prototype?** `false` (Infrastructure / Docker / CI chore; no UI).
- **Next Stage on Approval:** Commit & merge `refin/17-docker-environments-ci` → `main` (transitions `#17` to `DevBacklog`), then implement on `chore/17-docker-environments-ci`.
