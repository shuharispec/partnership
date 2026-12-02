---
issue: 5
title: "Phase 1: Scaffold .NET 8 Solution, Central Package Management & Local PostgreSQL"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #5 — .NET 8 Solution Scaffold, Central Package Management & Local PostgreSQL

> **Issue:** [#5](https://gitlab.com/wladimir_l_com/partnership/-/work_items/5) · **Related:** [PLAN.md](../../PLAN.md), [Spec #4](./issue-4.md), [ADR-001](../adr/001-foss-stack-and-license-policy.md), [ADR-002](../adr/002-postgres-and-low-ram-containers.md), [development.md](../development.md), [containers-infra.md](../containers-infra.md)

---

## 1. Goal & Scope

Scaffold the initial **`.NET 8`** solution with **Central Package Management (`Directory.Packages.props`)**, **PostgreSQL 16 (`postgres:16-alpine`)** via Docker Compose, and base DI / health-check wiring so any developer can clone, start PostgreSQL, build, and run tests in **under 2 minutes** using **100% permissive FOSS** packages.

### In Scope
1. Solution & project layout (`Partnership.sln`, `src/Partnership.Api`, `tests/Partnership.UnitTests`) targeting `net8.0`.
2. Central Package Management (`Directory.Packages.props`) and shared MSBuild defaults (`Directory.Build.props`) enforcing permissive FOSS-only packages.
3. Local database container setup (`docker-compose.yml` with `postgres:16-alpine`, `< 250 MB RAM` budget) and committed `.env.example`.
4. Baseline `Program.cs` DI registration:
   - `Scoped` EF Core `PartnershipDbContext` (Npgsql provider).
   - `Scoped` `IDbConnection` factory (Npgsql connection for Dapper read queries).
   - Global `IExceptionHandler` + RFC 7807 `ProblemDetails` middleware registration.
   - Health check endpoints: `/health/live` (self) and `/health/ready` (PostgreSQL connectivity).
5. Baseline smoke unit test in `Partnership.UnitTests` verifying `xUnit` + `Shouldly` + `NSubstitute` execution.

### Out of Scope (Tracked in Follow-Up Issues)
- `Partner` entity CRUD endpoints, DTOs, and initial EF Core migration (next Phase 1 story, following [Spec #4](./issue-4.md)).
- Multi-layer Clean Architecture split (`Domain`, `Application`, `Infrastructure` projects — Phase 2).
- Multi-stage API `Dockerfile`, `RabbitMQ`, `Aspire Dashboard`, and `Ollama` services (Phase 3–4).

---

## 2. Target File Structure (Phase 1 Scaffold)

```text
PartnerShip/
├── .env.example                           # Safe local dev defaults (committed)
├── .gitignore                             # Ignore bin/, obj/, .env, user secrets
├── docker-compose.yml                     # postgres:16-alpine (lite/default, < 250 MB RAM)
├── Directory.Build.props                  # Shared net8.0, Nullable, ImplicitUsings, TreatWarningsAsErrors
├── Directory.Packages.props               # Central Package Management (FOSS-only pinned versions)
├── Partnership.sln                        # Solution referencing Api + UnitTests
├── src/
│   └── Partnership.Api/
│       ├── Partnership.Api.csproj
│       ├── Program.cs                     # DI lifetimes, ProblemDetails, OpenAPI/Scalar, /health/*
│       ├── appsettings.json
│       ├── appsettings.Development.json
│       ├── Data/
│       │   └── PartnershipDbContext.cs    # Minimal DbContext shell wired to Npgsql
│       └── Middleware/
│           └── GlobalExceptionHandler.cs  # RFC 7807 ProblemDetails IExceptionHandler
└── tests/
    └── Partnership.UnitTests/
        ├── Partnership.UnitTests.csproj
        └── HealthSmokeTests.cs            # Verifies xUnit + Shouldly + NSubstitute setup
```

---

## 3. Central Package Management (`Directory.Packages.props`)

All NuGet package versions are managed centrally (`<ManagePackageVersionsCentrally>true</ManagePackageVersionsCentrally>`). Project `.csproj` files MUST omit `Version="..."` attributes.

### Approved FOSS Packages (Per [ADR-001](../adr/001-foss-stack-and-license-policy.md))

| Package | Target Project | Pinned Version (`.NET 8` line) | License | Purpose |
| :--- | :--- | :---: | :--- | :--- |
| `Npgsql` | `Partnership.Api` | `8.0.x` | PostgreSQL | ADO.NET driver for Dapper `IDbConnection` |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | `Partnership.Api` | `8.0.x` | PostgreSQL | EF Core 8 PostgreSQL provider |
| `Microsoft.EntityFrameworkCore.Design` | `Partnership.Api` | `8.0.x` | MIT | `dotnet ef` design-time tooling (`PrivateAssets="all"`) |
| `Dapper` | `Partnership.Api` | `2.1.x` | Apache-2.0 | Lightweight raw-SQL read queries |
| `AspNetCore.HealthChecks.NpgSql` | `Partnership.Api` | `8.0.x` | Apache-2.0 | PostgreSQL readiness probe for `/health/ready` |
| `Swashbuckle.AspNetCore` *(or `Microsoft.AspNetCore.OpenApi` + `Scalar.AspNetCore`)* | `Partnership.Api` | `8.x` / `1.x` | MIT | OpenAPI spec + interactive docs at `/scalar` |
| `Microsoft.NET.Test.Sdk` | `Partnership.UnitTests` | `17.11.x` | MIT | Test host |
| `xunit` | `Partnership.UnitTests` | `2.9.x` | Apache-2.0 | Unit test framework |
| `xunit.runner.visualstudio` | `Partnership.UnitTests` | `2.8.x` | Apache-2.0 | VSTest adapter |
| `Shouldly` | `Partnership.UnitTests` | `4.2.x` | BSD-2-Clause | Expressive assertions (FOSS alternative to FluentAssertions v8+) |
| `NSubstitute` | `Partnership.UnitTests` | `5.3.x` | BSD-3-Clause | Mocking library |

> **Version Pinning Rule:** During implementation, pin exact patch versions (e.g., `8.0.11`) verified by `dotnet restore` against NuGet.org with zero NU19xx vulnerability warnings.

### Shared MSBuild Settings (`Directory.Build.props`)
- `<TargetFramework>net8.0</TargetFramework>`
- `<Nullable>enable</Nullable>`
- `<ImplicitUsings>enable</ImplicitUsings>`
- `<AnalysisLevel>latest</AnalysisLevel>`

---

## 4. Docker Compose & Environment Configuration

### `docker-compose.yml` (Phase 1 `lite` Baseline)
- **Service:** `postgres` using `postgres:16-alpine` (runs by default without requiring `--profile`, matching `docker compose up postgres -d`).
- **Network:** `partnership-net` (`bridge`).
- **Port:** `${POSTGRES_PORT:-5432}:5432`.
- **Memory Limit:** `mem_limit: 256m` (typical idle footprint ~60 MB, well within the `< 250 MB RAM` budget per [ADR-002](../adr/002-postgres-and-low-ram-containers.md)).
- **Persistence:** Named volume `partnership_pgdata:/var/lib/postgresql/data`.
- **Healthcheck:** `pg_isready -U ${POSTGRES_USER:-postgres} -d ${POSTGRES_DB:-partnership}` (`interval: 5s`, `timeout: 3s`, `retries: 10`).

### `.env.example` (Committed, Zero Secrets)
```dotenv
# Local PostgreSQL (docker-compose.yml)
POSTGRES_DB=partnership
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_PORT=5432

# ASP.NET Core (.NET double-underscore convention)
ASPNETCORE_ENVIRONMENT=Development
ConnectionStrings__Default=Host=localhost;Port=5432;Database=partnership;Username=postgres;Password=postgres
Messaging__Transport=Postgres
AI__Provider=Mock
```

> Note: When running `api` inside Docker in Phase 3, `docker-compose.yml` overrides `ConnectionStrings__Default` with `Host=postgres`. For Phase 1 local `dotnet run`, `Host=localhost` works out of the box against `docker compose up postgres -d`.

---

## 5. DI Lifetimes & Application Wiring (`Program.cs`)

| Service | Lifetime | Registration / Notes |
| :--- | :---: | :--- |
| `PartnershipDbContext` | **Scoped** | `builder.Services.AddDbContext<PartnershipDbContext>(opt => opt.UseNpgsql(connectionString))` |
| `IDbConnection` | **Scoped** | `builder.Services.AddScoped<IDbConnection>(_ => new NpgsqlConnection(connectionString))` — disposed automatically at end of HTTP request |
| `IExceptionHandler` (`GlobalExceptionHandler`) | **Singleton** | Registered via `AddExceptionHandler<GlobalExceptionHandler>()` + `AddProblemDetails()` |
| Health Checks | **Scoped/Singleton** | `/health/live` (predicate `_ => false`, always 200 when process is alive) and `/health/ready` (runs `npgsql` check against `ConnectionStrings:Default`) |

- Fail-fast validation: If `ConnectionStrings:Default` is missing or whitespace at startup (outside test overrides), throw a clear `InvalidOperationException` naming `ConnectionStrings__Default`.

---

## 6. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | Solution & projects created targeting `net8.0` | `dotnet sln Partnership.sln list` shows `src/Partnership.Api` and `tests/Partnership.UnitTests` |
| 2 | Central Package Management active & FOSS-only | `Directory.Packages.props` exists; no `Version=` in `.csproj` files; `dotnet restore` succeeds cleanly |
| 3 | Local PostgreSQL boots `< 250 MB RAM` | `docker compose up postgres -d` → container reaches `(healthy)`; `docker stats --no-stream` shows `< 250 MiB` |
| 4 | Build & unit tests pass on fresh clone | `dotnet build --no-restore` (0 errors) and `dotnet test --no-build` (all tests pass) |
| 5 | DI lifetimes & health checks verified | `GET /health/live` → `200 OK`; `GET /health/ready` → `200 OK` (with Postgres up) / `503` (with Postgres stopped) |
| 6 | MR & Kanban traceability | Conventional Commits referencing `(#5)`, non-Draft MR with `Closes #5`, verified in QA |

---

## 7. Handoff Readiness

- **Needs Prototype?** `false` (backend & infrastructure scaffold only; no UI).
- **Next Stage on Approval:** Merge `refin/5-scaffold-dotnet8-postgres` → `main` (auto-transitions `#5` from `Refin` → `DevBacklog`), then implement on `chore/5-scaffold-dotnet8-postgres`.
