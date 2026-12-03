---
issue: 11
title: "Phase 2: Clean Architecture Split & Tactical DDD (Domain Layer)"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #11 — Clean Architecture Split & Tactical DDD (Domain Layer)

> **Issue:** [#11](https://gitlab.com/wladimir_l_com/partnership/-/work_items/11) · **Related:** [PLAN.md](../../PLAN.md), [app-architecture.md](../app-architecture.md), [ADR-001](../adr/001-foss-stack-and-license-policy.md)

---

## 1. Goal & Scope

Extract a **100% dependency-free `Partnership.Domain` class library** from `Partnership.Api`, transforming the Phase 1 anemic `Partner` entity into a **Tactical DDD aggregate root** with strongly-typed Value Objects (`Email`, `TaxId`), encapsulated state transitions, typed `DomainException` invariant guards, and raised Domain Events (`PartnerCreatedDomainEvent`, `PartnerTierChangedDomainEvent`, `PartnerStatusChangedDomainEvent`).

### In Scope
1. **New Project `src/Partnership.Domain/Partnership.Domain.csproj`:**
   - Targets `net8.0` via root `Directory.Build.props` (`Nullable`, `ImplicitUsings`, `AnalysisLevel=latest`, `TreatWarningsAsErrors=true`).
   - **Zero** `<PackageReference>` and **zero** `<ProjectReference>` entries (pure BCL only).
   - Added to `Partnership.sln` under the `src` solution folder.
2. **Domain Primitives (`src/Partnership.Domain/Common/`):**
   - `DomainException`: typed exception carrying a machine-readable `Code` and human-readable `Message` for domain invariant violations.
   - `IDomainEvent`: marker interface with `Guid EventId` and `DateTimeOffset OccurredAt`.
   - `Entity`: base class holding `Guid Id`, a private `List<IDomainEvent> _domainEvents`, `IReadOnlyCollection<IDomainEvent> DomainEvents`, `RaiseDomainEvent(...)`, and `ClearDomainEvents()`.
3. **Strongly-Typed Value Objects (`src/Partnership.Domain/ValueObjects/`):**
   - `TaxId` (`sealed record`): normalizes via stripping non-alphanumeric characters (`Normalize(string?)`), enforces non-empty and `<= 32` chars (`MaxLength = 32`), exposes `Create(string?)` (throws `DomainException` on violation), `TryCreate(string?, out TaxId?)`, and `ToString()`.
   - `Email` (`sealed record`): trims whitespace (`Normalize(string?)`), validates RFC-style email format (no internal whitespace, `MailAddress.TryCreate`, domain dot after `@`, `<= 254` chars, `MaxLength = 254`), normalizes comparison semantics (`NormalizedValue` lowercase), exposes `Create(string?)`, `TryCreate(string?, out Email?)`, and `ToString()`.
4. **Encapsulated `Partner` Aggregate (`src/Partnership.Domain/Partners/`):**
   - `Partner` (`sealed class : Entity`) with private setters and a private parameterless constructor for EF Core materialization.
   - `PartnerTier` (`Bronze`, `Silver`, `Gold`) and `PartnerStatus` (`Pending`, `Active`, `Suspended`).
   - Factory method `Partner.Create(string name, TaxId taxId, Email email, PartnerTier tier, DateTimeOffset utcNow, PartnerStatus status = PartnerStatus.Pending, Guid? id = null)`:
     - Enforces non-empty trimmed `Name` (`<= 200` chars), defined `Tier`/`Status`, and raises `PartnerCreatedDomainEvent`.
   - Behavior methods:
     - `UpdateDetails(string name, TaxId taxId, Email email, DateTimeOffset utcNow)` — guards against deleted partner, updates core details and `UpdatedAt`.
     - `ChangeTier(PartnerTier newTier, DateTimeOffset utcNow)` — guards against deleted partner and invalid enum; if tier changes, updates `Tier`, `UpdatedAt`, and raises `PartnerTierChangedDomainEvent`.
     - `ChangeStatus(PartnerStatus newStatus, DateTimeOffset utcNow)` — guards against deleted partner and invalid enum; enforces valid lifecycle transitions (cannot transition back to `Pending` once `Active` or `Suspended`); if status changes, updates `Status`, `UpdatedAt`, and raises `PartnerStatusChangedDomainEvent`.
     - `SoftDelete(DateTimeOffset utcNow)` — idempotent guard (throws `DomainException` if already deleted), sets `DeletedAt` and `UpdatedAt`.
   - Domain Events:
     - `PartnerCreatedDomainEvent(Guid EventId, Guid PartnerId, string Name, string TaxId, string Email, PartnerTier Tier, PartnerStatus Status, DateTimeOffset OccurredAt)`
     - `PartnerTierChangedDomainEvent(Guid EventId, Guid PartnerId, PartnerTier PreviousTier, PartnerTier NewTier, DateTimeOffset OccurredAt)`
     - `PartnerStatusChangedDomainEvent(Guid EventId, Guid PartnerId, PartnerStatus PreviousStatus, PartnerStatus NewStatus, DateTimeOffset OccurredAt)`
5. **Minimal API & Persistence Alignment (Zero Breaking Schema/Contract Changes):**
   - Remove `src/Partnership.Api/Domain/*` and reference `Partnership.Domain` from `Partnership.Api` and `Partnership.UnitTests`.
   - Update `PartnerConfiguration` to map `TaxId` and `Email` Value Objects via EF Core `HasConversion(...)` to the exact existing PostgreSQL columns (`tax_id VARCHAR(32)`, `email VARCHAR(254)`) — **zero breaking migration required**.
   - Update `PartnerWriteService`, `PartnerReadService`, `PartnerResponse`, and `PartnerRequestValidator` to use `Partnership.Domain` types and factory/behavior methods.
   - Map `DomainException` in `GlobalExceptionHandler` to `422 Unprocessable Entity` (`application/problem+json` RFC 7807 `ProblemDetails` with `code` extension).
   - Update `src/Partnership.Api/Dockerfile` to copy `src/Partnership.Domain/Partnership.Domain.csproj` and `src/Partnership.Domain/` so container builds continue passing.
6. **Comprehensive Domain Unit Tests:**
   - Add unit tests in `tests/Partnership.UnitTests/Domain/` covering `TaxId`, `Email`, `Partner.Create`, `UpdateDetails`, `ChangeTier`, `ChangeStatus` (including invalid transitions like `Active -> Pending`), `SoftDelete`, and raised Domain Events (`DomainEvents` + `ClearDomainEvents`).
   - Add an architecture/dependency test verifying `Partnership.Domain` assembly has zero references to EF Core, Npgsql, Dapper, or ASP.NET Core.
   - Add `GlobalExceptionHandler` test covering `DomainException` -> `422 Unprocessable Entity`.

### Out of Scope (Tracked in Next Slices)
- `Partnership.Application`, CQRS handlers (`ICommandHandler` / `IQueryHandler`), and `FluentValidation` — tracked in `#12`.
- `Partnership.Infrastructure` extraction (`DbContext`, Migrations, Dapper read repositories) — tracked in `#13`.
- Domain event persistence (Transactional Outbox) & RabbitMQ publishing — tracked in Phase 4.

---

## 2. Target File Structure

```text
PartnerShip/
├── Partnership.sln                                         # Add Partnership.Domain under src/
├── docs/specs/issue-11.md                                  # This specification
├── src/
│   ├── Partnership.Domain/
│   │   ├── Partnership.Domain.csproj                       # Zero external dependencies
│   │   ├── Common/
│   │   │   ├── DomainException.cs
│   │   │   ├── Entity.cs
│   │   │   └── IDomainEvent.cs
│   │   ├── Partners/
│   │   │   ├── Events/
│   │   │   │   ├── PartnerCreatedDomainEvent.cs
│   │   │   │   ├── PartnerStatusChangedDomainEvent.cs
│   │   │   │   └── PartnerTierChangedDomainEvent.cs
│   │   │   ├── Partner.cs
│   │   │   ├── PartnerStatus.cs
│   │   │   └── PartnerTier.cs
│   │   └── ValueObjects/
│   │       ├── Email.cs
│   │       └── TaxId.cs
│   └── Partnership.Api/
│       ├── Dockerfile                                      # Copy Partnership.Domain before restore/publish
│       ├── Partnership.Api.csproj                          # ProjectReference -> Partnership.Domain
│       ├── Data/Configurations/PartnerConfiguration.cs     # ValueConverter for TaxId & Email
│       ├── Middleware/GlobalExceptionHandler.cs            # Map DomainException -> 422 ProblemDetails
│       └── ... (updated imports & PartnerWriteService)
└── tests/
    └── Partnership.UnitTests/
        ├── Domain/
        │   ├── DomainArchitectureTests.cs
        │   ├── EmailValueObjectTests.cs
        │   ├── PartnerAggregateTests.cs
        │   └── TaxIdValueObjectTests.cs
        └── ... (existing tests updated to Partnership.Domain)
```

---

## 3. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | `Partnership.Domain` has zero infrastructure/framework dependencies | Inspect `Partnership.Domain.csproj` + automated `DomainArchitectureTests` passes |
| 2 | `TaxId` and `Email` Value Objects normalize and enforce invariants | `TaxIdValueObjectTests` & `EmailValueObjectTests` pass |
| 3 | `Partner` enforces invariants, state transitions, and raises Domain Events | `PartnerAggregateTests` pass |
| 4 | `DomainException` maps to RFC 7807 `422 Unprocessable Entity` | `GlobalExceptionHandlerTests` passes |
| 5 | Full solution builds with zero warnings and all tests pass | `dotnet build -c Release` and `dotnet test` exit `0` |
| 6 | Docker image still builds cleanly with multi-project layout | `docker build -f src/Partnership.Api/Dockerfile -t partnership-api:local .` exits `0` (when Docker is available) |

---

## 4. Handoff Readiness

- **Needs Prototype?** `false` (Backend Clean Architecture & Tactical DDD refactoring; no UI).
- **Next Stage on Approval:** Commit & merge `refin/11-domain-layer-tactical-ddd` → `main` (transitions `#11` to `DevBacklog`), then implement on `feature/11-domain-layer-tactical-ddd`.
