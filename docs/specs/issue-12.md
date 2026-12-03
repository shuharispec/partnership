---
issue: 12
title: "Phase 2: Application Layer, CQRS Handlers & FluentValidation"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #12 — Application Layer, CQRS Handlers & FluentValidation

> **Issue:** [#12](https://gitlab.com/wladimir_l_com/partnership/-/work_items/12) · **Related:** [PLAN.md](../../PLAN.md), [app-architecture.md](../app-architecture.md), [Spec #11](./issue-11.md), [ADR-001](../adr/001-foss-stack-and-license-policy.md)

---

## 1. Goal & Scope

Introduce the **`Partnership.Application`** layer to mediate all Partner write and read use cases through lightweight, zero-commercial-license in-process **CQRS handlers** (`ICommandHandler<TCommand, TResult>` / `IQueryHandler<TQuery, TResult>`) and **`FluentValidation` (`Apache-2.0`)** validators returning standardized RFC 7807 `400 Bad Request` (`ValidationProblemDetails`).

### In Scope
1. **New Project `src/Partnership.Application/Partnership.Application.csproj`:**
   - References only `Partnership.Domain` + `FluentValidation` (`11.11.0`, `Apache-2.0`) + `FluentValidation.DependencyInjectionExtensions` (`11.11.0`, `Apache-2.0`) via Central Package Management (`Directory.Packages.props`).
   - **Zero** EF Core, Npgsql, Dapper, or ASP.NET Core dependencies.
   - Added to `Partnership.sln` under the `src` solution folder.
2. **CQRS & Port Abstractions (`src/Partnership.Application/Common/`):**
   - `ICommandHandler<in TCommand, TResult>` and `IQueryHandler<in TQuery, TResult>` (in-process dispatch; Wolverine deferred to Phase 4).
   - `PartnerConflictException` (moved from `Partnership.Api.Services` into `Partnership.Application.Common.Exceptions`).
   - `PagedResult<T>` (application-level pagination DTO).
   - `IPartnerRepository` (write-side port: `GetByIdAsync`, `FindConflictAsync`, `Add`, `SaveChangesAsync`).
   - `IPartnerReadRepository` (read-side port: `GetByIdAsync`, `GetPagedAsync`).
3. **Partner Use Cases & FluentValidation (`src/Partnership.Application/Partners/`):**
   - `PartnerDto` (canonical read/write projection matching existing API JSON contract).
   - **Commands:**
     - `CreatePartnerCommand` + `CreatePartnerCommandValidator` + `CreatePartnerCommandHandler`
     - `UpdatePartnerCommand` + `UpdatePartnerCommandValidator` + `UpdatePartnerCommandHandler`
     - `DeletePartnerCommand` + `DeletePartnerCommandHandler`
   - **Queries:**
     - `GetPartnerByIdQuery` + `GetPartnerByIdQueryHandler`
     - `GetPartnersQuery` + `GetPartnersQueryValidator` + `GetPartnersQueryHandler`
   - **DI Registration (`DependencyInjection.cs`):** `services.AddApplication()` registering all handlers and FluentValidation validators.
4. **API & Persistence Alignment (`Partnership.Api`):**
   - Implement `IPartnerRepository` (`EfPartnerRepository` using `PartnershipDbContext`) and `IPartnerReadRepository` (`DapperPartnerReadRepository` using `IDbConnection`) in `Partnership.Api/Data/Repositories/` (ready to move verbatim into `Partnership.Infrastructure` in `#13`).
   - Refactor `PartnerEndpoints` to dispatch directly to `ICommandHandler<...>` / `IQueryHandler<...>` and validate inputs via `IValidator<...>` returning RFC 7807 `ValidationProblemDetails` (`400 Bad Request`).
   - Remove obsolete `PartnerRequestValidator`, `IPartnerWriteService`, `PartnerWriteService`, `IPartnerReadService`, and `PartnerReadService`.
   - Update `src/Partnership.Api/Dockerfile` to copy `src/Partnership.Application/Partnership.Application.csproj` and `src/Partnership.Application/`.
5. **Unit & Architecture Tests (`tests/Partnership.UnitTests/Application/`):**
   - `ApplicationArchitectureTests`: verifies `Partnership.Application` has zero EF Core, Npgsql, Dapper, ASP.NET Core, or `Partnership.Api` references.
   - Handler unit tests (`CreatePartnerCommandHandlerTests`, `UpdatePartnerCommandHandlerTests`, `DeletePartnerCommandHandlerTests`, `GetPartnersQueryHandlerTests`) using `xUnit`, `Shouldly`, and `NSubstitute`.
   - Validator unit tests (`PartnerValidatorsTests`) verifying field-level error keys (`name`, `taxId`, `email`, `tier`, `status`, `page`, `pageSize`).
   - Update `PartnerEndpointsTests` to test endpoints against mocked `ICommandHandler` / `IQueryHandler` + real FluentValidation validators.

### Out of Scope (Tracked in `#13`)
- Moving `PartnershipDbContext`, `Migrations`, `EfPartnerRepository`, and `DapperPartnerReadRepository` into `Partnership.Infrastructure`.

---

## 2. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | `Partnership.Application` has zero infra/ASP.NET dependencies | `ApplicationArchitectureTests` passes |
| 2 | All Partner write/read use cases mediated through CQRS handlers | `PartnerEndpoints` injects only handlers & validators |
| 3 | Invalid inputs return RFC 7807 `ValidationProblemDetails` (`400 Bad Request`) | `PartnerValidatorsTests` & `PartnerEndpointsTests` pass |
| 4 | Solution builds with `0` warnings, all tests pass, ADR-001 compliance passes | `dotnet build -c Release`, `dotnet test`, `check_compliance.py` |

---

## 3. Handoff Readiness

- **Needs Prototype?** `false` (Backend Clean Architecture & CQRS layer; no UI).
- **Next Stage on Approval:** Commit & merge `refin/12-application-cqrs-validation` → `main`, then implement on `feature/12-application-cqrs-validation`.
