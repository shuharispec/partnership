# Partnership — Incremental Senior .NET 8 Engineering Plan (100% FOSS)

> **Objective:** Build **Partnership** (a Partner Management & Onboarding platform) from scratch using an **incremental, production-style architecture** built on a **100% Free and Open-Source Software (FOSS)** stack (`C#`, `.NET 8`, `PostgreSQL`, `Docker`, `RabbitMQ` / `PostgreSQL Outbox`, `OpenTelemetry`, `Angular`, `TypeScript`, and `GitLab CI`).
>
> **Core Constraints:**
> - **Public & License-Clean:** Permissive OSS licenses only (`MIT`, `Apache-2.0`, `BSD`, `PostgreSQL License`) — zero commercial/proprietary license traps.
> - **Zero-Cost Infrastructure:** Runs locally in `< 400 MB RAM` via `docker compose up` with zero paid API keys, and deploys cleanly to free-tier hosting (PaaS or Always-Free VPS).
> - **Documentation Hub:** See [architecture.md](./architecture.md) for the complete system blueprint, container topology, testing, management, monitoring, and ADRs.

---

## Domain Overview: `Partnership`

A clean, realistic B2B domain that starts simple and scales naturally into events, resilience, and AI:
- **Core Entity (`Partner`):** `Id`, `Name`, `TaxId`, `Email`, `Tier` (`Bronze`, `Silver`, `Gold`), `Status` (`Pending`, `Active`, `Suspended`), `CreatedAt`, `UpdatedAt`.
- **Core Workflows:** Register a partner, update tier/status, query active partners with filtering/pagination, emit `PartnerCreated` / `PartnerTierChanged` events, and (in Phase 4) score partner fit using a pluggable AI provider (defaulting to a zero-cost Mock/Rule provider, with optional local Ollama or free-tier API).

---

## Architecture Evolution

```mermaid
flowchart LR
    P0["Phase 0: Workstation & Bootstrap<br/>.NET 8 SDK + Docker/Postgres + glab"] --> P1["Phase 1: Lean Core API<br/>.NET 8 + PostgreSQL + EF Core + Dapper + xUnit"]
    P1 --> P2["Phase 2: Clean Architecture<br/>Domain / App / Infra / API + CQRS"]
    P2 --> P3["Phase 3: Event-Driven & Docker<br/>Docker Compose + Wolverine/RabbitMQ + Polly"]
    P3 --> P4["Phase 4: Observability, AI & Frontend<br/>OTel + Aspire Dashboard + JWT + Angular + Playwright"]
```

---

## Phase 0 — Workstation Setup & Bootstrap (Pre-Flight)

**Goal:** Prepare a clean, 100% FOSS local workstation with `.NET 8`, `PostgreSQL 16` via containers, and `GitLab` CLI tooling ready from Day 1 — eliminating SQLite-to-PostgreSQL rework while deferring frontend tooling until Phase 4.

### Core Prerequisites (Required Before Phase 1)
- **`.NET 8 SDK`** (`MIT`) + **`dotnet-ef`** global tool (`MIT`) for local build, test, and EF Core migrations
- **Container Runtime (FOSS-safe):** `Docker Engine` on WSL2/Linux (`Apache-2.0`), `Rancher Desktop` (`Apache-2.0`), or `Podman Desktop` (`Apache-2.0`) — runs `postgres:16-alpine` from Phase 1
- **`Git`** (`GPL-2.0`) + **`glab` CLI** (`MIT`) authenticated against GitLab Free for MRs and the 17-stage Kanban workflow

### Deferred Prerequisites (Phase 4 Gate)
- **`Node.js 20 LTS`** (`MIT`), Angular CLI (`MIT`), and `Playwright` (`Apache-2.0`) — only installed/verified when starting Phase 4

### Deliverables
- [x] `dotnet --list-sdks` includes `8.x` (`8.0.428`) and `dotnet ef --version` (`8.0.34`) succeeds
- [x] Container runtime (`Docker 29.5.2`) is running and `postgres:16-alpine` (`PostgreSQL 16.16`) boots cleanly
- [x] `git` and `glab auth status` verified against the GitLab repository (`wladimir_l_com/partnership`)
- [ ] Base `.env.example` and `docker-compose.yml` (`postgres` service) ready for Phase 1 *(tracked in `#5`)*

---

## Phase 1 — Lean Core API (Week 1: Hands-On Kata)

**Goal:** Rebuild core C# / .NET 8 fluency with zero over-engineering and zero paid dependencies.

### Stack (100% FOSS)
- **Runtime:** `.NET 8` (`ASP.NET Core Web API`, MIT)
- **Database:** `PostgreSQL 16` (`postgres:16-alpine` via Docker, PostgreSQL License — primary from Day 1 per Phase 0; `SQLite` optional only as a zero-container fallback)
- **Data Access (CQRS-lite):**
  - **EF Core + Npgsql** for writes (`POST`, `PUT`, `DELETE`) + Migrations
  - **Dapper** for reads (`GET /partners`, `GET /partners/{id}`) with raw SQL
- **Resilience & Error Handling:** `async/await` + `CancellationToken` end-to-end, `IExceptionHandler` + `ProblemDetails`
- **Testing:** `xUnit` (Apache-2.0), `Shouldly` (BSD-2-Clause), `NSubstitute` (BSD-3-Clause) — minimum 3 unit/service tests

### Deliverables
- [ ] Solution structure: `Partnership.Api` + `Partnership.UnitTests`
- [ ] DI lifetimes properly configured (`Scoped` for `DbContext` and `IDbConnection`)
- [ ] CRUD endpoints working end-to-end with OpenAPI / Scalar or Swagger UI
- [ ] `dotnet test` passing all `xUnit` tests

---

## Phase 2 — Clean Architecture, Tactical DDD & CQRS (Week 2)

**Goal:** Structure the codebase for maintainability, testability, and senior architectural interviews.

### Stack & Patterns
- **Layers:**
  - `Partnership.Domain` (dependency-free: Entities, Value Objects like `Email` / `TaxId`, Domain Events)
  - `Partnership.Application` (Use Cases, Commands/Queries, DTOs, Interfaces)
  - `Partnership.Infrastructure` (EF Core `DbContext`, Dapper read repositories, Migrations)
  - `Partnership.Api` (Thin endpoints, Middleware, DI wiring)
- **CQRS & Validation:** Lightweight in-process handlers (zero commercial license dependency) or `Wolverine` (MIT) + `FluentValidation` (Apache-2.0)

### Deliverables
- [ ] Zero infrastructure dependencies inside `Partnership.Domain`
- [ ] Input validation returning standardized `400 Bad Request` (`ValidationProblemDetails`)
- [ ] Unit tests covering Domain invariants and Application handlers

---

## Phase 3 — Docker, Async Messaging & Resilience (Week 3)

**Goal:** Close the top infrastructure gaps (`Docker`, `Async Messaging`, `Resilience`) while keeping memory usage low enough for any developer laptop or free server.

### Stack & Patterns
- **Containers:** Multi-stage `Dockerfile` for `.NET 8` + `docker-compose.yml` with two profiles:
  - `lite` (default): `api` + `postgres:16-alpine` (uses PostgreSQL-backed Outbox/Queue, `< 250 MB RAM`)
  - `full`: adds `rabbitmq:3-management-alpine` + `.NET Aspire Dashboard` (`< 500 MB RAM`)
- **Messaging:** Publish `PartnerCreated` event via `Wolverine` (MIT) or `Rebus` (MIT)
  - **Transactional Outbox Pattern** for atomic DB write + event publish
  - **Idempotent Consumer** + **Dead Letter Queue (DLQ)** for poison messages
- **Resilience & Health:** `Polly` / `Microsoft.Extensions.Http.Resilience` (retry with exponential backoff + circuit breaker) + ASP.NET Core **Health Checks** (`/health/live`, `/health/ready`)

### Deliverables
- [ ] Full stack boots with a single `docker compose up`
- [ ] Producer & Consumer exchanging `PartnerCreated` events reliably
- [ ] `/health/ready` endpoint verifying PostgreSQL (and RabbitMQ in `full` profile) connectivity

---

## Phase 4 — Observability, Auth, AI, Frontend & CI/CD (Week 4+)

**Goal:** Turn `Partnership` into a flagship, public, zero-cost full-stack + AI-enabled portfolio project.

### Stack & Patterns
- **Observability:** `OpenTelemetry` (Apache-2.0) structured logs, metrics & traces exported via OTLP to `.NET Aspire Dashboard` (MIT, local Docker)
- **Authentication:** Self-contained `ASP.NET Core Identity` + `JWT Bearer` (MIT) — zero external tenant setup required
- **AI in .NET:** `Microsoft.Extensions.AI` (MIT) / `Semantic Kernel` (MIT) behind an `IPartnerFitEvaluator` interface:
  - Default: **Rule-based / Mock provider** (works offline with `$0` and zero API keys)
  - Optional: **Ollama** (MIT, local container) or free-tier external API via env var
- **Frontend & E2E (Phase 4 Prerequisites Gate: `Node.js 20 LTS` + Angular CLI + Playwright):** `Angular` (MIT) + `TypeScript` (Apache-2.0) dashboard + `Playwright` (Apache-2.0) E2E test suite
- **CI/CD & Free Hosting:** `GitLab CI` + `GitLab Container Registry` ([ADR-005](./docs/adr/005-gitlab-ci-cd-alignment.md)) running `dotnet build`, `dotnet test`, Docker build, and `Playwright`; deployable to free-tier PaaS (Render/Koyeb + Neon + Cloudflare Pages) or Oracle Cloud Always Free

### Deliverables
- [ ] Automated CI/CD pipeline green on `main`
- [ ] Complete architecture documentation rooted at [architecture.md](./architecture.md) + ADRs in [docs/adr/](./docs/adr/README.md)
- [ ] Public repository with `MIT` license and 1-command local Docker setup
