---
issue: 13
title: "Phase 2: Infrastructure Layer Refactoring & Thin API"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #13 — Infrastructure Layer Refactoring & Thin API

> **Issue:** [#13](https://gitlab.com/wladimir_l_com/partnership/-/work_items/13) · **Related:** [PLAN.md](../../PLAN.md), [app-architecture.md](../app-architecture.md), [Spec #11](./issue-11.md), [Spec #12](./issue-12.md)

---

## 1. Goal & Scope

Complete Phase 2 Clean Architecture separation by extracting all persistence, database connectivity, EF Core migrations, Dapper read queries, and PostgreSQL health checks into a dedicated **`Partnership.Infrastructure`** project, leaving **`Partnership.Api`** as a thin HTTP presentation & composition root layer ready for Phase 3 (JWT Auth & Angular SPA).

### In Scope
1. **New Project `src/Partnership.Infrastructure/Partnership.Infrastructure.csproj`:**
   - References `Partnership.Application` and `Partnership.Domain`.
   - Owns all persistence NuGet packages: `Npgsql`, `Npgsql.EntityFrameworkCore.PostgreSQL`, `Dapper`, and `Microsoft.Extensions.Diagnostics.HealthChecks.Abstractions` (or `Microsoft.Extensions.Diagnostics.HealthChecks` via `FrameworkReference` / package — wait: `Microsoft.Extensions.Diagnostics.HealthChecks.Abstractions` `8.0.0`, SPDX `MIT`, keeps it lightweight without referencing ASP.NET Core!).
   - Added to `Partnership.sln` under the `src` solution folder.
   - `<InternalsVisibleTo Include="Partnership.UnitTests" />` for unit testing `PostgresReadinessHealthCheck` internal constructor.
2. **Moved Persistence & Health Components (`src/Partnership.Infrastructure/`):**
   - `Persistence/PartnershipDbContext.cs`
   - `Persistence/Configurations/PartnerConfiguration.cs`
   - `Persistence/Migrations/*` (namespaces and snapshot updated to `Partnership.Infrastructure.Persistence` and `Partnership.Domain.Partners.Partner`)
   - `Persistence/Repositories/EfPartnerRepository.cs` (translates PostgreSQL unique violation `23505` into `PartnerConflictException` so `Partnership.Api` needs zero EF Core / Npgsql imports)
   - `Persistence/Repositories/DapperPartnerReadRepository.cs`
   - `Health/PostgresReadinessHealthCheck.cs`
   - `DependencyInjection.cs`:
     - `AddInfrastructure(this IServiceCollection services, string connectionString)` — registers `NpgsqlDataSource`, `PartnershipDbContext`, scoped `IDbConnection`, `IPartnerRepository`, and `IPartnerReadRepository`.
     - `ApplyMigrationsAsync(this IServiceProvider services, CancellationToken cancellationToken)` — runs `dbContext.Database.MigrateAsync()` in an async scope when `Database:ApplyMigrationsOnStartup` is `true`.
3. **Thin `Partnership.Api` Composition Root:**
   - Remove `src/Partnership.Api/Data/` and `src/Partnership.Api/Health/`.
   - Remove `Dapper`, `Npgsql`, and `Npgsql.EntityFrameworkCore.PostgreSQL` from `Partnership.Api.csproj` (keep only `Microsoft.EntityFrameworkCore.Design` with `PrivateAssets="all"` for `dotnet ef` startup-project CLI support, plus OpenAPI/Scalar).
   - Reference `Partnership.Application` and `Partnership.Infrastructure` from `Partnership.Api.csproj`.
   - Clean up `GlobalExceptionHandler.cs` (no `Microsoft.EntityFrameworkCore` or `Npgsql` imports; relies on `PartnerConflictException` and `DomainException`).
   - Clean up `Program.cs` (calls `builder.Services.AddApplication()`, `builder.Services.AddInfrastructure(connectionString)`, and `await app.Services.ApplyMigrationsAsync()`).
   - Update `src/Partnership.Api/Dockerfile` to copy `src/Partnership.Infrastructure/Partnership.Infrastructure.csproj` and `src/Partnership.Infrastructure/`.
4. **Architecture & Regression Verification (`tests/Partnership.UnitTests/`):**
   - Add `ApiArchitectureTests.cs` verifying `Partnership.Api` has zero direct code references to `Dapper`, `Npgsql`, or `Microsoft.EntityFrameworkCore`.
   - Update `PostgresReadinessHealthCheckTests.cs` to import `Partnership.Infrastructure.Health`.
   - Verify full solution builds (`Release`, `0` warnings/errors), passes all tests in CI, and passes `check_compliance.py`.

---

## 2. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | `Partnership.Api` has zero direct `DbContext`, `Npgsql`, or `Dapper` code | `ApiArchitectureTests` passes + `Partnership.Api.csproj` inspection |
| 2 | All persistence & migrations live in `Partnership.Infrastructure` | `src/Partnership.Infrastructure/Persistence/` structure |
| 3 | Solution builds with `0` warnings, tests pass, and ADR-001 compliance passes | `dotnet build -c Release`, CI `dotnet:test`, `check_compliance.py` |
| 4 | Multi-stage `Dockerfile` copies all 4 `src/` projects cleanly | `src/Partnership.Api/Dockerfile` updated and CI passes |

---

## 3. Handoff Readiness

- **Needs Prototype?** `false` (Backend Clean Architecture refactoring; no UI).
- **Next Stage on Approval:** Commit & merge `refin/13-infrastructure-layer-thin-api` → `main`, then implement on `chore/13-infrastructure-layer-thin-api`.
