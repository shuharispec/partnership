# Spec — Issue #33: Identity & Role Model (`people` → `partnership_users` → `partners`)

## 1. Overview
Refactors the identity, person, and partner data model so that every authenticated user is explicitly identified upon login as an unpromoted `User`, a `Partner`, an `Admin`, or a dual-role `Admin + Partner`.

**Core Lifecycle:**
1. **Self-Registration (`POST /api/v1/auth/register`):** Creates a `Person` (`people`) and an authentication account (`partnership_users`) with the base `NewUser` role and **no** `partners` record.
2. **Admin Promotion:** An `Admin` promotes an already-registered `Person` to:
   - **`Partner`** (creates a `partners` row linked via `user_id`, assigns the `Partner` role, and automatically removes `NewUser`), and/or
   - **`Admin`** (assigns the `Admin` role and automatically removes `NewUser`; no `partners` row is required unless the Admin also holds equity).
3. **Partner Removal (`DELETE /api/v1/partners/{id}`):** Soft-deletes the `partners` row, revokes the `Partner` role from `AspNetUserRoles`, and restores `NewUser` if the user is not an `Admin` (maintaining `hasRole("Partner") ⇔ hasActivePartnerRow`).
4. **JWT Claims & Authorization:** Login issues a JWT containing `role` (`NewUser` | `Partner` | `Admin`), `person_id`, and (when an active `partners` record exists) `partner_id`.

---

## 2. Data Model (`PartnershipDbContext`)

```mermaid
erDiagram
    people {
        uuid id PK
        string name
        string tax_id UK
        string email UK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    partnership_users {
        uuid id PK
        uuid person_id FK,UK
        string email
        string user_name
        string full_name
    }
    partners {
        uuid id PK
        uuid user_id FK,UK
        string tier "Bronze|Silver|Gold"
        string status "Pending|Active|Suspended"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    adhesion_requests {
        uuid id PK
        uuid campaign_id FK
        uuid partner_id FK
        bigint requested_quotas
        numeric unit_price
        numeric total_amount
        string status "Pending|Approved|Rejected"
        string rejection_reason
        timestamptz created_at
        timestamptz updated_at
    }

    people ||--|| partnership_users : "person_id (1:1)"
    partnership_users ||--o| partners : "user_id (1:1, required on partners)"
    partners ||--o{ adhesion_requests : "partner_id"
```

### Physical Schema & Constraints
- **`people`:**
  - Owns `name`, `tax_id` (partial unique index `ux_people_tax_id_active` where `deleted_at IS NULL`), and `email` (unique among active records `ux_people_email_active`).
- **`partnership_users` (renamed from `AspNetUsers`):**
  - `ApplicationUser` mapped via `modelBuilder.Entity<ApplicationUser>().ToTable("partnership_users")`.
  - Adds required `person_id` (`Guid`, unique FK `ux_partnership_users_person_id` → `people.id`, `OnDelete(DeleteBehavior.Restrict)`).
- **`partners`:**
  - Drops duplicated `name`, `tax_id`, and `email` columns; adds required `user_id` (`Guid`, unique FK `ux_partners_user_id` → `partnership_users.id`, `OnDelete(DeleteBehavior.Restrict)`).
  - Retains `tier`, `status`, `created_at`, `updated_at`, `deleted_at`.
- **`adhesion_requests`:**
  - Replaces raw `user_id` string with `partner_id` (`Guid` FK → `partners.id`) while keeping `partner_name` snapshot (or joining `partners -> partnership_users -> people`).

### Idempotent Data Migration Strategy
1. Create `people` table.
2. Copy existing `partners` (`id`, `name`, `tax_id`, `email`, timestamps) into `people`, and create missing `people` rows for existing `AspNetUsers` without a matching `partners` email.
3. Rename `AspNetUsers` → `partnership_users` and add `person_id`.
4. Link each `partnership_users` row to its `people.id` (provisioning a `partnership_users` account for any legacy `partners` row without a user).
5. Add `user_id` to `partners`, populate from `partnership_users`, enforce `NOT NULL` + unique FK, and drop `partners.name`, `partners.tax_id`, `partners.email`.
6. Backfill `adhesion_requests.partner_id` from `partners` (matched via `partnership_users.email`) before replacing `user_id`.
7. Update `AspNetRoles`: replace `Operator` with `Partner` and ensure `User` role exists.

---

## 3. Auth, Roles & JWT Claims

### `AppRoles`
- `Admin` — Partnership Manager / Committee.
- `Partner` — Promoted shareholder / partner (strictly 1:1 with active `partners` row).
- `NewUser` — Newly self-registered person awaiting Admin promotion (automatically removed upon promotion to `Partner` or `Admin`).

### JWT Claims (`JwtTokenGenerator`)
| Claim | Type | When Included |
| :--- | :--- | :--- |
| `sub` / `NameIdentifier` | `Guid` | Always (`partnership_users.Id`) |
| `email` | `string` | Always |
| `role` | `string[]` | Always (`User`, `Partner`, and/or `Admin`) |
| `person_id` | `Guid` | Always (`ApplicationUser.PersonId`) |
| `partner_id` | `Guid` | When a `partners` row exists for `user_id` (and not soft-deleted) |

### Role Policy Split (API Authorization)

| Policy | Allowed Roles | Endpoints |
| :--- | :--- | :--- |
| **`Authenticated`** | Any valid JWT (`User`, `Partner`, `Admin`) | `GET /api/v1/auth/me` |
| **`PartnerOrAdmin`** | `Partner` or `Admin` | `GET /api/v1/cap-table`, `GET /api/v1/campaigns`, `GET /api/v1/campaigns/{id}`, `POST /api/v1/campaigns/{id}/adhesions` *(requires `partner_id` claim)* |
| **`AdminOnly`** | `Admin` | `GET /api/v1/people`, `POST /api/v1/people/{id}/promote-admin`, `GET/POST/PUT/DELETE /api/v1/partners`, `POST/PUT/publish/close` `/api/v1/campaigns`, Approval Queue (#31) |

---

## 4. API Contract Changes

### Auth Endpoints (`/api/v1/auth`)
- **`POST /api/v1/auth/register`**
  - Request: `{ email, password, fullName, taxId }` (`taxId` required and validated by `TaxId` Value Object; normalized uniqueness checked on `people`).
  - Behavior: Creates `Person` + `ApplicationUser` (`partnership_users`) with role `User` (no `partners` row). Returns `AuthResponse` with `personId`, `partnerId: null`, `roles: ['User']`.
- **`POST /api/v1/auth/login`** & **`GET /api/v1/auth/me`**
  - Returns `{ accessToken?, expiresAt?, userId, email, fullName, personId, partnerId, roles }`.

### People & Promotion Endpoints (`/api/v1/people` & `/api/v1/partners`)
- **`GET /api/v1/people`** (`AdminOnly`)
  - Lists registered people with optional `?promoted=false|true` filter, returning `{ id, name, taxId, email, userId, roles, partnerId }`.
- **`POST /api/v1/partners`** (`AdminOnly`)
  - **Promote registered Person to Partner:** Accepts `{ personId, tier, status? }` (validates that the person exists, has a `partnership_users` account, and is not already an active Partner). Creates the `partners` row (`user_id = user.Id`) and grants `AppRoles.Partner`.
- **`POST /api/v1/people/{id:guid}/promote-admin`** (`AdminOnly`)
  - Grants `AppRoles.Admin` to the person's `partnership_users` account (without requiring a `partners` row).

### Adhesion Endpoints (`/api/v1/campaigns/{id}/adhesions`)
- `GET /api/v1/campaigns/{id}`: Reads `partner_id` claim (if present) to load `partnerCurrentQuotas` and `existingPendingRequest` directly without email matching.
- `POST /api/v1/campaigns/{id}/adhesions`: Requires `partner_id` claim (`403 Forbidden` if an `Admin` without a `partners` record attempts to submit) AND requires `partner.Status == PartnerStatus.Active` (`422 UnprocessableEntity` for `Pending` or `Suspended` partners).

---

## 5. Frontend (`src/frontend`) Behavior & Acceptance
- **Register Screen (`/register`):** Adds `TaxId` field (`mask="taxId"`, required) and sends it in `RegisterRequest`.
- **`AuthService`:** Decodes/stores `roles`, `personId`, and `partnerId`; exposes computed signals `isAdmin()`, `isPartner()`, `isPendingPromotion()` (`!isAdmin() && !isPartner()`).
- **Route Guards & AppShell Navigation:**
  - Unpromoted `User` is routed to `/pending-activation` showing an informational card ("Account registered — awaiting Admin promotion to Partner") and a Sign out button.
  - `Partner` sees `Dashboard`, `Campaigns`, and `/campaigns/:id` (Adhesion Simulator). Management actions (`+ New Campaign`, `Edit`, `Publish`, `Close`, `Partners` admin CRUD) are hidden/disabled for non-Admins.
  - `Admin` sees `Dashboard`, `Campaigns`, and `People & Partners` (`/partners`), a single unified table of all registered `people` / `partnership_users` with:
    - **Quick Filter Pills:** `All Users`, `Partners`, `Admins`, and `Pending Promotion` (`!partnerId && !Admin`), alongside search, `Tier`, and `Status` filters (no redundant top-right `Promote to Partner` button).
    - **Status Column:** Promoted Partners show `Active` / `Pending` / `Suspended`; pure `Admin`s show `—`; unpromoted `NewUser`s show `Pending Promotion`.
    - **Contextual Row Actions:** Unpromoted rows show **Promote to Partner** and **Grant Admin**; promoted Partner rows show **Edit**, **Grant Admin** (when not yet Admin), and **Delete**.
- **Login Screen (`/login`):** Displays both `admin@partnership.local` and `partner@partnership.local` demo credentials for local/dev testing.
- **Identity Seeder (`IdentitySeeder`):** Seeds `admin@partnership.local` (`Admin`) and `partner@partnership.local` (`Partner` + `Person` + `Partner` record) for local/dev testing and E2E suites.

---

## 6. Verification Plan
- **Unit & Architecture Tests (`Partnership.UnitTests`):**
  - `Person` validation (`TaxId`, `Email`, `Name`), `Partner` requiring `UserId`, `AdhesionRequest` requiring `PartnerId`.
  - `JwtTokenGenerator` emitting `person_id`, `partner_id` (when present), and `Admin` / `Partner` / `User` roles.
  - Endpoint authorization tests verifying `403 Forbidden` when a `Partner` or `User` calls `AdminOnly` endpoints, and `403`/`422` when a non-Partner `Admin` attempts `SubmitAdhesion`.
- **Frontend Tests & E2E (`vitest` + `playwright`):**
  - Update `AuthService` specs and auth/partner E2E flows to register with `TaxId` and test both `Admin` and `Partner` logins.
