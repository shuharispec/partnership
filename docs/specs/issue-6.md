---
issue: 6
title: "Phase 1: Partner CRUD API (EF Core Writes, Dapper Reads, OpenAPI & ProblemDetails)"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #6 — Phase 1: Partner CRUD API (EF Core Writes, Dapper Reads, OpenAPI & ProblemDetails)

> **Issue:** [#6](https://gitlab.com/wladimir_l_com/partnership/-/work_items/6) · **Related:** [PLAN.md](../../PLAN.md), [Spec #4](./issue-4.md), [Spec #5](./issue-5.md), [ADR-001](../adr/001-foss-stack-and-license-policy.md)

---

## 1. Goal & Scope

Implement the full Phase 1 **`Partner` CRUD API** on top of the `#5` `.NET 8` scaffold, adhering strictly to the REST contract and PostgreSQL schema defined in [Spec #4](./issue-4.md), using **CQRS-lite** (`EF Core + Npgsql` for writes, `Dapper` parameterized SQL for reads), end-to-end `CancellationToken` propagation, RFC 7807 `ProblemDetails`, and OpenAPI / Scalar documentation.

### In Scope
1. **Domain Model & Enums:** `Partner` entity plus `PartnerTier` (`Bronze`, `Silver`, `Gold`) and `PartnerStatus` (`Pending`, `Active`, `Suspended`) enums, with normalization helpers (`TaxId` strips non-alphanumeric characters; `Email` trimmed).
2. **EF Core Mapping & Initial Migration:** `IEntityTypeConfiguration<Partner>` (`PartnerConfiguration`) mapping snake_case columns, `CHECK` constraints, soft-delete global query filter (`deleted_at IS NULL`), and partial indexes (`ux_partners_tax_id_active`, `ux_partners_email_active`, `ix_partners_status_tier`), plus initial migration (`InitialPartners`).
3. **CQRS-Lite Services:**
   - **Writes (`IPartnerWriteService` / `PartnerWriteService`):** `POST`, `PUT`, and soft `DELETE` via `PartnershipDbContext` (EF Core + Npgsql) with duplicate `taxId` / `email` conflict detection.
   - **Reads (`IPartnerReadService` / `PartnerReadService`):** `GET /api/v1/partners` (filtered by `search`, `tier`, `status` + paginated) and `GET /api/v1/partners/{id}` via Dapper (`CommandDefinition` with `CancellationToken` and explicit `WHERE deleted_at IS NULL`).
4. **Minimal API Endpoints & OpenAPI:** Route group `/api/v1/partners` (`PartnerEndpoints`), `JsonStringEnumConverter` for string enums in JSON and OpenAPI schema, DTO records, request validation returning `400 ValidationProblemDetails`, and `201 Created` with `Location` header.
5. **RFC 7807 Error Handling:** Extend `GlobalExceptionHandler` to map PostgreSQL unique violations (`23505`) / conflict exceptions to `409 Conflict` (`ProblemDetails`) and malformed request/JSON errors (`BadHttpRequestException`) to `400 Bad Request` (`ProblemDetails`).
6. **Unit Tests (`Partnership.UnitTests`):** `xUnit` + `Shouldly` + `NSubstitute` tests covering request validation, normalization, write/soft-delete/conflict behaviors, pagination math, and exception-to-`ProblemDetails` mapping.

### Out of Scope (Tracked in Follow-Up Issues)
- Multi-project Clean Architecture split (`Domain`, `Application`, `Infrastructure`) and `FluentValidation` (Phase 2).
- Async domain events (`PartnerCreated`, `PartnerTierChanged`), Transactional Outbox / RabbitMQ, and API `Dockerfile` (Phase 3).
- Authentication/JWT, OpenTelemetry, AI fit scoring, and Angular frontend (Phase 4).

---

## 2. Target File Structure

```text
PartnerShip/
├── src/
│   └── Partnership.Api/
│       ├── Program.cs                              # Register JSON enum converter, Partner services, MapPartnerEndpoints()
│       ├── Data/
│       │   ├── PartnershipDbContext.cs             # Add DbSet<Partner> + ApplyConfigurationsFromAssembly
│       │   ├── Configurations/
│       │   │   └── PartnerConfiguration.cs         # Table, snake_case columns, CHECK & partial unique indexes, query filter
│       │   └── Migrations/
│       │       └── <timestamp>_InitialPartners.cs  # EF Core initial migration for `partners`
│       ├── Domain/
│       │   ├── Partner.cs                          # Partner entity + normalization helpers
│       │   ├── PartnerTier.cs                      # Bronze | Silver | Gold
│       │   └── PartnerStatus.cs                    # Pending | Active | Suspended
│       ├── Contracts/
│       │   ├── CreatePartnerRequest.cs
│       │   ├── UpdatePartnerRequest.cs
│       │   ├── PartnerResponse.cs
│       │   ├── PartnerListQuery.cs
│       │   └── PagedResponse.cs
│       ├── Services/
│       │   ├── IPartnerWriteService.cs
│       │   ├── PartnerWriteService.cs              # EF Core writes + soft delete + conflict checks
│       │   ├── IPartnerReadService.cs
│       │   ├── PartnerReadService.cs               # Dapper parameterized SQL reads
│       │   └── PartnerConflictException.cs         # Domain/persistence conflict -> 409 ProblemDetails
│       ├── Endpoints/
│       │   ├── PartnerEndpoints.cs                 # /api/v1/partners Minimal API group + OpenAPI metadata
│       │   └── PartnerRequestValidator.cs          # Lightweight Phase 1 validation -> ValidationProblemDetails
│       └── Middleware/
│           └── GlobalExceptionHandler.cs           # Map 400, 409 (conflict / Postgres 23505), and 500 ProblemDetails
└── tests/
    └── Partnership.UnitTests/
        ├── HealthSmokeTests.cs                     # Existing smoke test
        ├── PartnerNormalizationAndValidationTests.cs
        ├── PartnerWriteServiceTests.cs
        └── GlobalExceptionHandlerTests.cs
```

---

## 3. Data Model, EF Core Configuration & Migration

Matches [Spec #4 §3](./issue-4.md#3-postgresql-schema--constraints-partners) verbatim:

| Property (`Partner`) | Column (`partners`) | PostgreSQL Type | Rules |
| :--- | :--- | :--- | :--- |
| `Id` | `id` | `UUID` (PK) | Generated (`Guid.NewGuid()`) on create |
| `Name` | `name` | `VARCHAR(200)` | Required, trimmed, `1..200` chars |
| `TaxId` | `tax_id` | `VARCHAR(32)` | Required, non-alphanumeric stripped, `1..32` chars; unique where `deleted_at IS NULL` (`ux_partners_tax_id_active`) |
| `Email` | `email` | `VARCHAR(254)` | Required, trimmed, valid email format, `<= 254` chars; unique on `LOWER(email)` where `deleted_at IS NULL` (`ux_partners_email_active`) |
| `Tier` | `tier` | `VARCHAR(16)` | Stored as string; `CHECK (tier IN ('Bronze', 'Silver', 'Gold'))` |
| `Status` | `status` | `VARCHAR(16)` | Stored as string; `CHECK (status IN ('Pending', 'Active', 'Suspended'))` |
| `CreatedAt` | `created_at` | `TIMESTAMPTZ` | UTC timestamp set on create |
| `UpdatedAt` | `updated_at` | `TIMESTAMPTZ` | UTC timestamp updated on create/update/soft-delete |
| `DeletedAt` | `deleted_at` | `TIMESTAMPTZ NULL` | `NULL` while active; set to UTC now on `DELETE` |

- **EF Core Global Query Filter:** `builder.HasQueryFilter(p => p.DeletedAt == null);`
- **Composite Filter Index:** `ix_partners_status_tier` on `(status, tier) WHERE deleted_at IS NULL`.
- **Expression Unique Index:** `ux_partners_email_active` on `LOWER(email) WHERE deleted_at IS NULL` (configured in migration / `HasIndex` SQL expression so case-insensitive uniqueness is enforced at the database level as well as in service checks).

---

## 4. CQRS-Lite Endpoints & Validation Rules

### Endpoints (`/api/v1/partners`)

| Method | Route | Handler / Service | Success | Errors |
| :--- | :--- | :--- | :---: | :--- |
| `POST` | `/api/v1/partners` | `IPartnerWriteService.CreateAsync` (EF Core) | `201 Created` + `Location: /api/v1/partners/{id}` | `400`, `409` |
| `GET` | `/api/v1/partners` | `IPartnerReadService.GetPagedAsync` (Dapper) | `200 OK` (`PagedResponse<PartnerResponse>`) | `400` |
| `GET` | `/api/v1/partners/{id:guid}` | `IPartnerReadService.GetByIdAsync` (Dapper) | `200 OK` (`PartnerResponse`) | `404` |
| `PUT` | `/api/v1/partners/{id:guid}` | `IPartnerWriteService.UpdateAsync` (EF Core) | `200 OK` (`PartnerResponse`) | `400`, `404`, `409` |
| `DELETE` | `/api/v1/partners/{id:guid}` | `IPartnerWriteService.DeleteAsync` (EF Core soft delete) | `204 No Content` | `404` |

### Validation & Query Rules
- **`CreatePartnerRequest` / `UpdatePartnerRequest`:**
  - `name`: required, non-whitespace, max 200 chars.
  - `taxId`: required; after stripping non-alphanumeric punctuation, length `1..32`.
  - `email`: required, trimmed, valid email format, max 254 chars.
  - `tier`: valid `PartnerTier` (`Bronze`, `Silver`, `Gold`).
  - `status`: valid `PartnerStatus` (`Pending`, `Active`, `Suspended`); defaults to `Pending` when omitted on `POST`, required on `PUT`.
- **`GET /api/v1/partners` Query Parameters:**
  - `search`: optional case-insensitive `ILIKE` match on `name`, `email`, or `tax_id` (parameterized).
  - `tier`: optional `PartnerTier` exact filter.
  - `status`: optional `PartnerStatus` exact filter.
  - `page`: default `1`, must be `>= 1` (else `400`).
  - `pageSize`: default `20`, must be `1..100` (else `400`).
  - Deterministic ordering: `ORDER BY created_at DESC, id DESC`.
  - Total pages: `totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize)`.

---

## 5. Error Handling (`ProblemDetails` — RFC 7807)

All error responses return `application/problem+json` with `traceId`:
- **`400 Bad Request`:** Validation failures (`Results.ValidationProblem(...)`) and malformed JSON / invalid enum values (`BadHttpRequestException`).
- **`404 Not Found`:** Missing or soft-deleted partner ID (`Results.Problem(statusCode: 404, ...)`).
- **`409 Conflict`:** Duplicate active `taxId` or `email` (`PartnerConflictException` or `DbUpdateException` wrapping `PostgresException` with `SqlState == "23505"`).
- **`500 Internal Server Error`:** Unhandled exceptions (sanitized outside `Development`).

---

## 6. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | Initial EF Core migration matches Spec #4 schema | `dotnet ef database update --project src/Partnership.Api` applies cleanly against `postgres:16-alpine`; `\d partners` shows columns, `CHECK` constraints, and all 3 partial indexes |
| 2 | CQRS-lite separation & `CancellationToken` propagation | Writes use `PartnershipDbContext`; reads use Dapper `IDbConnection` + `CommandDefinition(..., cancellationToken: ct)` with parameterized SQL |
| 3 | Full CRUD & error statuses verified end-to-end | `POST` (`201` + `Location`) → `GET /{id}` (`200`) → `GET` filtered/paginated (`200`) → `PUT` (`200`) → duplicate `POST` (`409` `ProblemDetails`) → invalid payload (`400` `ValidationProblemDetails`) → `DELETE` (`204`) → `GET /{id}` (`404`) |
| 4 | OpenAPI & Scalar UI active in Development | `GET /openapi/v1.json` returns valid OpenAPI doc listing all 5 partner endpoints; `/scalar` renders interactive UI |
| 5 | Build & unit tests pass cleanly | `dotnet build` (0 warnings/errors) and `dotnet test` (all unit tests pass) |
| 6 | MR & Kanban traceability | Conventional Commits referencing `(#6)`, non-Draft MR with `Closes #6`, QA sign-off logged |

---

## 7. Handoff Readiness

- **Needs Prototype?** `false` (REST API backend only; no UI).
- **Next Stage on Approval:** Update `status` to `Ready for DevBacklog`, commit & merge `refin/6-partner-crud-api` → `main` (auto-transitions `#6` from `Refin` → `DevBacklog`), then implement on `feature/6-partner-crud-api`.
