# Feature: Authentication, Identity & Role Model

- **Domain:** `auth`
- **Capability:** `overview`
- **Status:** `Active`
- **Last Synced Story:** `#36` *(consolidating `#14`, `#16`, `#33`, `#34`)*

---

## 1. Purpose & Scope
Manages user self-registration, JWT Bearer authentication, role-based authorization (`NewUser`, `Partner`, `Admin`), and the canonical 3-entity identity chain (`people` -> `partnership_users` -> `partners`).
- **In Scope:** Self-registration (`/register`), email/password login (`/login`), JWT token issuance and claims, current-user inspection (`/api/v1/auth/me`), Angular route guards (`guestGuard`, `authGuard`, `workspaceGuard`, `adminGuard`), and `/pending-activation` landing for unpromoted `NewUser` accounts.
- **Out of Scope / Boundaries:** People & Partner CRUD and promotion workflows (owned by [`people-partners.md`](./people-partners.md)), password reset emails, SSO/OAuth2 providers, and MFA.

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **Anonymous (`guestGuard`)** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `/login`, `/register` | Redirected to `/dashboard` or `/pending-activation` if already authenticated |
| **`NewUser` (`authGuard`)** | `GET /api/v1/auth/me`, `/pending-activation` | Cannot access workspace routes (`/dashboard`, `/campaigns`, `/partners`) until promoted by an `Admin` |
| **`Partner` (`workspaceGuard`)** | Workspace read/simulation routes (`/dashboard`, `/campaigns`, `/campaigns/:id`), submit adhesion requests | Strictly 1:1 with an active `partners` row (`hasRole("Partner") <=> hasActivePartnerRow`); blocked from `/partners` and Admin mutations |
| **`Admin` (`adminGuard`)** | All workspace routes, `/partners`, People/Partner promotions, Campaign management | May optionally also hold the `Partner` role (`Admin + Partner`) when holding equity |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Self-registration creates Person + User with `NewUser` role
- **Given** an unregistered individual submits valid `{ email, password, fullName, taxId }` to `POST /api/v1/auth/register`
- **When** the email and normalized `taxId` are unique among active `people` records
- **Then** the API creates a `Person` (`people`) and an `ApplicationUser` (`partnership_users`) linked 1:1 via `person_id` with role `NewUser` and no `partners` row, returning `201 Created` with a JWT (`personId`, `partnerId: null`, `roles: ["NewUser"]`), and the frontend routes the user to `/pending-activation`.

### Behavior 2: Duplicate email or TaxId rejected on registration
- **Given** an active `Person` already exists with the same email or normalized `taxId`
- **When** `POST /api/v1/auth/register` is called
- **Then** the API returns `409 Conflict` (RFC 7807 `ProblemDetails`) without creating partial records.

### Behavior 3: Login and JWT claim resolution
- **Given** a registered user submits valid credentials to `POST /api/v1/auth/login`
- **When** authentication succeeds via ASP.NET Core Identity
- **Then** the API returns `200 OK` with a signed JWT containing `sub` (`userId`), `email`, `role[]`, `person_id`, and `partner_id` (included only when an active `partners` row exists for `user_id`), and `GET /api/v1/auth/me` reflects the active claims.

### Behavior 4: Invalid credentials and route guard enforcement
- **Given** an unauthenticated user or invalid credentials
- **When** `POST /api/v1/auth/login` receives wrong credentials or a protected route is accessed without the required role
- **Then** login returns `401 Unauthorized`, unauthorized API calls return `401`/`403`, and Angular route guards redirect to `/login`, `/pending-activation`, or `/dashboard` accordingly.

## 4. Business Rules & Invariants
- **BR-01 (Identity Chain):** Every `partnership_users` row references exactly one `people` row (`person_id`, unique FK, `OnDelete.Restrict`). Every `partners` row references exactly one `partnership_users` row (`user_id`, unique FK, `OnDelete.Restrict`).
- **BR-02 (Partner Role Invariant):** `hasRole("Partner")` MUST always equal `hasActivePartnerRow`. Promoting a person to `Partner` or `Admin` automatically removes `NewUser`; soft-deleting a `Partner` revokes `Partner` and restores `NewUser` if not an `Admin`.
- **BR-03 (API Authorization Policies):**
  - `Authenticated`: any valid JWT (`GET /api/v1/auth/me`).
  - `PartnerOrAdmin`: `Partner` or `Admin` (`cap-table`, `campaigns` read, `adhesions` submit with `partner_id`).
  - `AdminOnly`: `Admin` (`people`, `partners`, `campaigns` mutations).
- **BR-04 (Validation & Error Format):** Requests are validated with FluentValidation and return RFC 7807 `ValidationProblem` (`400`) or `ProblemDetails` (`401`/`403`/`409`).

## 5. Interfaces, Data & UI References
- **API Endpoints (`src/Partnership.Api/Endpoints/AuthEndpoints.cs`):**
  - `POST /api/v1/auth/register` *(Anonymous)* -> `201 Created` (`AuthResponse`)
  - `POST /api/v1/auth/login` *(Anonymous)* -> `200 OK` (`AuthResponse`)
  - `GET /api/v1/auth/me` *(`Authenticated`)* -> `200 OK` (`CurrentUserResponse`)
- **Core Entities / Value Objects:** `Person` (`people`), `ApplicationUser` (`partnership_users`), `Email`, `TaxId`, `AppRoles` (`Admin`, `Partner`, `NewUser`).
- **UI Routes (`src/frontend/src/app/app.routes.ts`):** `/login`, `/register`, `/pending-activation`. Design tokens & primitives in `DESIGN.md` and `src/frontend/COMPONENTS.md`.

## 6. Related Stories (Change History)
| Story | Date / Release | Summary of Delta Applied |
| :--- | :--- | :--- |
| `#14` | `2026-12-06` | Implemented ASP.NET Core Identity and JWT Bearer authentication backend. |
| `#16` | `2026-12-06` | Integrated Angular login/register flow, auth guards, HTTP interceptor, and Playwright E2E tests. |
| `#33` | `2026-12-08` | Refactored identity model to `people` -> `partnership_users` -> `partners` with `NewUser`, `Partner`, `Admin` roles and JWT claims. |
| `#34` | `2026-12-08` | Backfilled `Partner` role in `AspNetUserRoles` for migrated legacy partners. |
| `#36` | `2026-12-09` | Consolidated baseline Living Feature Spec ahead of `v0.1.0`. |
