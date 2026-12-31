# Partnership — Incremental Senior .NET 8 Engineering Plan (100% FOSS)

> **Objective:** Build **Partnership** (a Partner Management & Onboarding platform) from scratch using an **incremental, production-style architecture** built on a **100% Free and Open-Source Software (FOSS)** stack (`C#`, `.NET 8`, `PostgreSQL`, `Docker`, `RabbitMQ` / `PostgreSQL Outbox`, `OpenTelemetry`, `Angular`, `TypeScript`, and `GitLab CI`).
>
> **Core Constraints:**
> - **Public & License-Clean:** Permissive OSS licenses only (`MIT`, `Apache-2.0`, `BSD`, `PostgreSQL License`) — zero commercial/proprietary license traps.
> - **Zero-Cost Infrastructure:** Runs locally in `< 400 MB RAM` via `docker compose up` with zero paid API keys, and deploys cleanly to free-tier hosting (PaaS or Always-Free VPS).
> - **Documentation Hub:** See [docs/architecture/architecture.md](./docs/architecture/architecture.md) for the complete system blueprint, container topology, testing, management, monitoring, and ADRs.

---

## Domain Overview: `Partnership`

A clean, realistic B2B domain that starts simple and scales naturally into events, resilience, and AI:
- **Core Entity (`Partner`):** `Id`, `Name`, `TaxId`, `Email`, `Tier` (`Bronze`, `Silver`, `Gold`), `Status` (`Pending`, `Active`, `Suspended`), `CreatedAt`, `UpdatedAt`.
- **Core Workflows:** Register a partner, update tier/status, query active partners with filtering/pagination, manage authenticated access and Partner CRUD via Angular SPA (Phase 3), emit `PartnerCreated` / `PartnerTierChanged` events (Phase 4), and score partner fit using a pluggable AI provider (Phase 5 — defaulting to a zero-cost Mock/Rule provider, with optional local Ollama or free-tier API).

---

## Architecture Evolution

```mermaid
flowchart LR
    P0["Phase 0: Workstation & Bootstrap<br/>.NET 8 SDK + Docker/Postgres + glab"] --> P1["Phase 1: Lean Core API<br/>.NET 8 + PostgreSQL + EF Core + Dapper + xUnit + CI"]
    P1 --> P2["Phase 2: Clean Architecture<br/>Domain / App / Infra / API + CQRS + Validation"]
    P2 --> P3["Phase 3: Auth, Frontend & E2E<br/>Identity/JWT + Angular SPA + Playwright"]
    P3 --> P4["Phase 4: Event-Driven & Docker<br/>Docker Compose + Wolverine/RabbitMQ + Polly"]
    P4 --> P5["Phase 5: Observability, AI & Deploy<br/>OTel + Aspire Dashboard + AI Evaluator + Free-Tier Hosting"]
```

---

## Phase 0 — Workstation Setup & Bootstrap (Pre-Flight)

**Goal:** Prepare a clean, 100% FOSS local workstation with `.NET 8`, `PostgreSQL 16` via containers, and `GitLab` CLI tooling ready from Day 1 — eliminating SQLite-to-PostgreSQL rework while deferring frontend tooling until the Phase 3 Gate.

### Core Prerequisites (Required Before Phase 1)
- **`.NET 8 SDK`** (`MIT`) + **`dotnet-ef`** global tool (`MIT`) for local build, test, and EF Core migrations
- **Container Runtime (FOSS-safe):** `Docker Engine` on WSL2/Linux (`Apache-2.0`), `Rancher Desktop` (`Apache-2.0`), or `Podman Desktop` (`Apache-2.0`) — runs `postgres:16-alpine` from Phase 1
- **`Git`** (`GPL-2.0`) + **`glab` CLI** (`MIT`) authenticated against GitLab Free for MRs and the 17-stage Kanban workflow

### Deferred Prerequisites (Phase 3 Gate)
- **`Node.js 20 LTS`** (`MIT`), Angular CLI (`MIT`), and `Playwright` (`Apache-2.0`) — installed/verified when starting Phase 3

### Deliverables
- [x] `dotnet --list-sdks` includes `8.x` (`8.0.428`) and `dotnet ef --version` (`8.0.34`) succeeds
- [x] Container runtime (`Docker 29.5.2`) is running and `postgres:16-alpine` (`PostgreSQL 16.16`) boots cleanly
- [x] `git` and `glab auth status` verified against the GitLab repository (`wladimir_l_com/partnership`)
- [x] Base `.env.example` and `docker-compose.yml` (`postgres` service) ready for Phase 1 *(delivered in `#5`)*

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
- [x] Solution structure: `Partnership.Api` + `Partnership.UnitTests` *(delivered in `#5`)*
- [x] DI lifetimes properly configured (`Scoped` for `DbContext` and `IDbConnection`) *(delivered in `#6`)*
- [x] CRUD endpoints working end-to-end with OpenAPI / Scalar or Swagger UI *(delivered in `#6`)*
- [x] `dotnet test` passing all `xUnit` tests + Health Endpoints *(delivered in `#7` & `#10`)*
- [x] Automated CI Pipeline (Build, Test, License & Vulnerability Scan + 4-Environment Gates) *(delivered in `#8`)*
- [x] Phase 1.5 (Infra Bridge): Multi-stage API `Dockerfile`, GitLab Container Registry & 4 Docker Environments wired to CI *(delivered in `#17`)*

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
- [x] Zero infrastructure dependencies inside `Partnership.Domain` *(delivered in `#11`)*
- [x] Input validation returning standardized `400 Bad Request` (`ValidationProblemDetails`) *(delivered in `#12`)*
- [x] Unit tests covering Domain invariants and Application handlers *(delivered in `#11` & `#12`)*
- [x] Clean Architecture 4-project separation (`Domain`, `Application`, `Infrastructure`, thin `Api`) *(delivered in `#13`)*

---

## Phase 3 — Authentication, Frontend (Angular) & E2E (Playwright) (Week 3)

**Goal:** Deliver a complete, secure, full-stack Partner Management experience with a dedicated Angular SPA, JWT authentication, and automated Playwright E2E coverage once the Phase 2 API contracts are stable.

### Prerequisites Gate
- **`Node.js 20 LTS`** (`MIT`), **Angular CLI** (`MIT`), and **`Playwright`** (`Apache-2.0`) verified locally and in GitLab CI.

### Stack & Patterns
- **Authentication:** Self-contained `ASP.NET Core Identity` + `JWT Bearer` (MIT) — zero external tenant setup required (`/auth/register`, `/auth/login`, role/policy-protected Partner endpoints).
- **Frontend SPA:** `Angular` (MIT) + `TypeScript` (Apache-2.0) in `src/frontend/` (standalone components, reactive forms, HTTP auth interceptor, standardized `ValidationProblemDetails` error handling).
  - **Core Screens:** Login/Register, Partner Dashboard (list with search, tier/status filters & pagination), Partner Create/Edit form, Tier & Status management actions.
- **E2E & CI:** `Playwright` (Apache-2.0) end-to-end test suite covering auth + Partner CRUD flows, integrated into GitLab CI (`build` + `lint` + `test` + `e2e`).

### Deliverables
- [x] JWT authentication protecting Partner API endpoints with unit/integration tests *(delivered in `#14`)*
- [x] Angular SPA workspace (`src/frontend/`) integrated with `Partnership.Api` *(delivered in `#15`)*
- [x] Full Partner CRUD + filtering/pagination + login flow working end-to-end in the browser *(delivered in `#16`)*
- [x] `Playwright` E2E smoke suite green locally and in GitLab CI *(delivered in `#16`)*
- [x] Design System expansion (`@angular/cdk` foundation, `[tooltip]` directive, 24 `ui-*` primitives) *(delivered in `#21`, bugfix in `#22`)*

---

## Phase 3.5 — Legacy Visual & Behavioral Parity (Ledger / Homer Alignment)

**Goal:** Customize the `PartnerShip` Angular design system (tokens, layout shell, `ui-*` primitives, and micro-interactions) so its visual identity, density, and user-facing behavior match the **Partnership Ledger** baseline (Homer / Bootstrap 3 visual language), while keeping the clean Angular 19 + Tailwind + `@angular/cdk` architecture (zero Bootstrap/jQuery runtime dependencies).

### Strategy (3-Layer Parity)
1. **Wave A — Visual & Behavioral Audit (Legacy → `DESIGN.md`):** Extract exact Homer colors, `Open Sans` typography, `.color-line` accent bar, `hpanel` framing, spacing/density, and jQuery plugin behaviors (`DataTables`, `Select2`, `SweetAlert`, `iCheck`, `Switchery`, `Ladda`, `Toastr`, `bootstrap-datepicker`) into `DESIGN.md` and a parity mapping spec.
2. **Wave B — Tokens & App Shell Parity:** Update semantic CSS variables (`tailwind.config.js`, global styles), typography, fixed navbar/sidebar/footer shell, page header + breadcrumb bar, and `hpanel`-style `ui-card` chrome.
3. **Wave C — Core Primitives Parity (Style + Behavior):** Align `ui-table` (DataTables density, striped/bordered rows, search/page-size/export toolbar), `ui-button` (Bootstrap/Ladda sizing, variants, loading state), `ui-input` / `ui-select` / `ui-combobox` (Select2), `ui-checkbox` / `ui-switch` (iCheck/Switchery), `ui-dialog` + `UiConfirmService` (SweetAlert), and `UiToastService` (Toastr), validated in `/design-system`.
4. **Wave D — Secondary Primitives & Side-by-Side Verification:** Align `ui-datepicker`, `ui-tabs`, `ui-dropdown`, `ui-breadcrumb`, `ui-progress`, `ui-textarea`, `ui-radio-group`, `ui-file-upload`, and `ui-transfer-list`; verify Partner screens (`PartnerListComponent`, `PartnerFormComponent`, Login) against the Ledger baseline + Playwright E2E regression.

### Deliverables
- [x] **Wave A:** Visual/behavioral audit completed and `DESIGN.md` updated with Homer-aligned tokens *(delivered in `#23`)*
- [x] **Wave B:** App shell (sidebar, topbar, `.color-line`, footer, page header) and `ui-card` (`hpanel`) parity delivered *(delivered in `#24`)*
- [x] **Wave C:** Core `ui-*` primitives (`ui-table`, `ui-button`, `ui-input`, `ui-select`, `ui-combobox`, `ui-checkbox`, `ui-switch`, `ui-dialog`, `UiToastService`) aligned in `/design-system` *(delivered in `#25`)*
- [x] **Wave D:** Secondary `ui-*` primitives aligned and side-by-side screen parity verified with green `vitest` + `Playwright` E2E *(delivered in `#26`)*

---

## Phase 3.6 — Partnership Core MVP (Portfolio)

**Goal:** Deliver the lean 4-view Partnership MVP defined in `docs/lean-inception.md` (**Create Campaign → Subscribe → Approve → Update Cap Table**), showcasing the full `PartnerShip + ShuhariSpec` E2E workflow (Dual-Track Refinement, Design System, .NET API + Angular SPA, and Playwright E2E) without excessive CRUD volume.

### Strategy (4 Vertical Slices)
1. **Slice 1 — Dashboard / Cap Table:** Domain entities (`Campaign`, `SubscriptionRequest`, `CapTableEntry`) + Cap Table API & Dashboard view (KPIs, distribution chart, shareholder table).
2. **Slice 2 — Campanhas:** Campaign listing with status filters (`Draft`, `Active`, `Closed`), simplified creation/edit, and publish action.
3. **Slice 3 — Detalhe da Campanha & Adesão:** Campaign rules display, interactive quota/vesting simulator, and subscription request submission (`Pending`).
4. **Slice 4 — Fila de Aprovações & E2E:** Pending requests queue with Approve/Reject actions, automatic Cap Table balance update, and full Playwright E2E coverage.

### Deliverables
- [ ] **Slice 1:** `Dashboard / Cap Table` view + Cap Table API & unit/integration tests
- [ ] **Slice 2:** `Campanhas` view (list, create/edit, publish) working E2E
- [ ] **Slice 3:** `Detalhe da Campanha & Adesão` view with interactive simulator + subscription submission
- [ ] **Slice 4:** `Fila de Aprovações` view updating Cap Table automatically + green `Playwright` E2E suite

---

## Phase 4 — Docker, Async Messaging & Resilience (Week 4)

**Goal:** Close the top infrastructure gaps (`Docker`, `Async Messaging`, `Resilience`) while keeping memory usage low enough for any developer laptop or free server.

### Stack & Patterns
- **Containers:** Multi-stage `Dockerfile` for `.NET 8` (and Angular static Nginx container) + `docker-compose.yml` with two profiles:
  - `lite` (default): `api` + `postgres:16-alpine` (uses PostgreSQL-backed Outbox/Queue, `< 250 MB RAM`)
  - `full`: adds `rabbitmq:3-management-alpine` + `.NET Aspire Dashboard` (`< 500 MB RAM`)
- **Messaging:** Publish `PartnerCreated` / `PartnerTierChanged` events via `Wolverine` (MIT) or `Rebus` (MIT)
  - **Transactional Outbox Pattern** for atomic DB write + event publish
  - **Idempotent Consumer** + **Dead Letter Queue (DLQ)** for poison messages
- **Resilience & Health:** `Polly` / `Microsoft.Extensions.Http.Resilience` (retry with exponential backoff + circuit breaker) + ASP.NET Core **Health Checks** (`/health/live`, `/health/ready`)

### Deliverables
- [ ] Full stack boots with a single `docker compose up`
- [ ] Producer & Consumer exchanging `PartnerCreated` events reliably
- [ ] `/health/ready` endpoint verifying PostgreSQL (and RabbitMQ in `full` profile) connectivity

---

## Phase 5 — Observability, AI & Free-Tier Deployment (Week 5+)

**Goal:** Turn `Partnership` into a flagship, public, zero-cost full-stack + AI-enabled portfolio project with production-grade telemetry and automated free-tier deployment.

### Stack & Patterns
- **Observability:** `OpenTelemetry` (Apache-2.0) structured logs, metrics & traces exported via OTLP to `.NET Aspire Dashboard` (MIT, local Docker)
- **AI in .NET:** `Microsoft.Extensions.AI` (MIT) / `Semantic Kernel` (MIT) behind an `IPartnerFitEvaluator` interface (surfaced in the Angular Partner details view):
  - Default: **Rule-based / Mock provider** (works offline with `$0` and zero API keys)
  - Optional: **Ollama** (MIT, local container) or free-tier external API via env var
- **CI/CD & Free Hosting:** `GitLab CI` + `GitLab Container Registry` ([ADR-005](./docs/architecture/adr/ADR-005-gitlab-ci-cd-alignment.md)) running backend, frontend, Docker build, and `Playwright`; deployable to free-tier PaaS (Render/Koyeb + Neon + Cloudflare Pages) or Oracle Cloud Always Free

### Deliverables
- [ ] OpenTelemetry traces, metrics & logs visible in `.NET Aspire Dashboard`
- [ ] `IPartnerFitEvaluator` working end-to-end (API + Angular UI) with zero-cost default provider
- [ ] Automated CI/CD pipeline green on `main` + free-tier deployment documented/verified
- [x] Complete architecture documentation rooted at [docs/architecture/architecture.md](./docs/architecture/architecture.md) + ADRs in [docs/architecture/adr/](./docs/architecture/adr/README.md)
- [ ] Public repository with `MIT` license and 1-command local Docker setup
