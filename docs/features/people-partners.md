# Feature: People & Partners Management

- **Domain:** `people-partners`
- **Capability:** `overview`
- **Status:** `Active`
- **Last Synced Story:** `#36` *(consolidating `#6`, `#11`, `#12`, `#15`, `#33`, `#34`)*

---

## 1. Purpose & Scope
Provides the Admin-only unified **People & Partners** directory (`/partners`), allowing Partnership Managers to inspect registered individuals, promote them to `Partner` or `Admin`, update partner tier/status, and soft-delete partners while preserving identity integrity.
- **In Scope:** Listing registered `people` with promotion/role status, promoting a registered `Person` to `Partner` (`Bronze | Silver | Gold`, `Pending | Active | Suspended`) or `Admin`, paginated/filtered Partner listing, Partner detail/update, and soft-delete with automatic role revocation.
- **Out of Scope / Boundaries:** Self-registration and JWT login (owned by [`auth.md`](./auth.md)), equity quota allocation ledger (owned by [`cap-table.md`](./cap-table.md)).

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **`Admin` (`AdminOnly` / `adminGuard`)** | List people, promote to `Partner` or `Admin`, list/view/update/soft-delete partners | All `/api/v1/people` and `/api/v1/partners` endpoints require `AdminOnly` |
| **`Partner` / `NewUser`** | None | Receives `403 Forbidden` on API and is blocked from `/partners` by `adminGuard` |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Admin lists registered people and filters by promotion status
- **Given** an authenticated `Admin` accesses `/partners` (`GET /api/v1/people` and `GET /api/v1/partners`)
- **When** filtering by promotion status (`?promoted=true|false`) or searching by name/tier/status with pagination
- **Then** the UI displays the unified People & Partners table with each person's roles (`Admin`, `Partner`, `NewUser`), partner tier/status, and accurate filtered `totalCount` in the table footer.

### Behavior 2: Admin promotes a registered Person to Partner
- **Given** an existing registered `Person` without an active `partners` record
- **When** an `Admin` submits `POST /api/v1/partners` with `{ personId, tier, status }`
- **Then** the API creates an active `Partner` linked to the person's `partnership_users` account (`user_id`), assigns the `Partner` role in `AspNetUserRoles`, removes `NewUser`, emits `PartnerCreatedDomainEvent`, and returns `201 Created`.

### Behavior 3: Admin grants the Admin role to a registered Person
- **Given** an existing registered `Person`
- **When** an `Admin` invokes `POST /api/v1/people/{id}/promote-admin`
- **Then** the API assigns the `Admin` role, removes `NewUser`, and returns `200 OK` with the updated `PersonSummaryDto` (returning `404 Not Found` if the person does not exist).

### Behavior 4: Admin updates or soft-deletes an active Partner
- **Given** an active `Partner` record
- **When** an `Admin` updates tier/status via `PUT /api/v1/partners/{id}` or removes the partner via `DELETE /api/v1/partners/{id}`
- **Then** updates validate domain invariants (`PartnerTierChangedDomainEvent` / `PartnerStatusChangedDomainEvent`), and deletion soft-deletes the `partners` row (`deleted_at`), revokes the `Partner` role, restores `NewUser` if not an `Admin`, and returns `204 No Content`.

## 4. Business Rules & Invariants
- **BR-01 (Promotion-Based Creation):** Partners are created by promoting an existing registered `Person` (`personId`), not by duplicating `name`/`tax_id`/`email` on the `partners` table.
- **BR-02 (Value Objects & Normalization):** `Email` and `TaxId` are validated and normalized via domain Value Objects; partial unique indexes enforce uniqueness among active `people` (`deleted_at IS NULL`).
- **BR-03 (CQRS & Clean Architecture):** Writes go through EF Core (`Partnership.Infrastructure`), reads use lightweight queries/Dapper projections, and domain events track creation, tier, and status transitions.
- **BR-04 (Soft Delete & Role Sync):** Soft-deleting a partner never deletes the underlying `Person` or `partnership_users` account, and always keeps `AspNetUserRoles` synchronized.

## 5. Interfaces, Data & UI References
- **API Endpoints (`src/Partnership.Api/Endpoints/PeopleEndpoints.cs`, `PartnerEndpoints.cs`):**
  - `GET /api/v1/people?promoted={bool?}` *(`AdminOnly`)* -> `200 OK` (`IReadOnlyList<PersonSummaryDto>`)
  - `POST /api/v1/people/{id:guid}/promote-admin` *(`AdminOnly`)* -> `200 OK` (`PersonSummaryDto`)
  - `POST /api/v1/partners` *(`AdminOnly`)* -> `201 Created` (`PartnerResponse`)
  - `GET /api/v1/partners?search=&tier=&status=&page=&pageSize=` *(`AdminOnly`)* -> `200 OK` (`PagedResponse<PartnerResponse>`)
  - `GET /api/v1/partners/{id:guid}` *(`AdminOnly`)* -> `200 OK` (`PartnerResponse`)
  - `PUT /api/v1/partners/{id:guid}` *(`AdminOnly`)* -> `200 OK` (`PartnerResponse`)
  - `DELETE /api/v1/partners/{id:guid}` *(`AdminOnly`)* -> `204 No Content`
- **Core Entities / Enums:** `Person`, `Partner`, `PartnerTier` (`Bronze`, `Silver`, `Gold`), `PartnerStatus` (`Pending`, `Active`, `Suspended`), `Email`, `TaxId`.
- **UI Route:** `/partners` (`PartnerListComponent`), using `ui-table`, `ui-badge`, `ui-drawer`/`ui-dialog`, and tokens from `DESIGN.md` / `src/frontend/COMPONENTS.md`.

## 6. Related Stories (Change History)
| Story | Date / Release | Summary of Delta Applied |
| :--- | :--- | :--- |
| `#6` | `2026-12-03` | Implemented initial Partner CRUD REST API with EF Core writes, Dapper reads, and ProblemDetails. |
| `#11`, `#12` | `2026-12-04` | Split into Clean Architecture + Tactical DDD (`Partner`, `Email`, `TaxId`, domain events) and CQRS + FluentValidation. |
| `#15` | `2026-12-06` | Built Angular Partner management UI (`/partners`). |
| `#33`, `#34` | `2026-12-08` | Unified People & Partners directory, promotion flows (`POST /api/v1/people/{id}/promote-admin`, `POST /api/v1/partners` by `personId`), legacy role backfill, and `ui-table` `totalCount` fix. |
| `#36` | `2026-12-09` | Consolidated baseline Living Feature Spec ahead of `v0.1.0`. |
