# Feature: Campaign Detail & Adhesion Simulator

- **Domain:** `campaigns`
- **Capability:** `adhesion-simulator`
- **Status:** `Active`
- **Last Synced Story:** `#36` *(consolidating `#30`, `#33`)*

---

## 1. Purpose & Scope
Provides the campaign detail and interactive quota adhesion simulator screen (`/campaigns/:id`), allowing a `Partner` to inspect campaign terms, simulate total investment and projected ownership `%` in real time, and submit a `Pending` adhesion request.
- **In Scope:** `GET /api/v1/campaigns/{id}` detail + equity context, real-time client-side investment/ownership calculation, `POST /api/v1/campaigns/{id}/adhesions` submission, duplicate pending-request guard, and read-only status banners for non-`Active` campaigns.
- **Out of Scope / Boundaries:** Campaign creation/editing/publishing (owned by [`management.md`](./management.md)), Admin approval/rejection queue and Cap Table quota debit (planned in `#31`).

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **`Partner` (`PartnerOrAdmin` + `partner_id` claim)** | View campaign details, simulate quota purchase, submit `Pending` adhesion request | Requires valid `partner_id` claim in JWT; cannot submit if campaign is not `Active`, `remainingQuotas == 0`, or a `Pending` request already exists |
| **`Admin` (without `Partner` role)** | View campaign details and availability | Cannot submit adhesion requests (`403 Forbidden` if no `partner_id` claim) |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Real-time adhesion simulation on an Active campaign
- **Given** a `Partner` opens `/campaigns/:id` for an `Active` campaign with `remainingQuotas > 0` and no open `Pending` request
- **When** the partner enters `requestedQuotas` between `1` and `remainingQuotas`
- **Then** the simulator calculates in real time: `totalAmount`, `incrementalOwnershipPct`, and `projectedTotalOwnershipPct`, and enables **Request Adhesion**.

### Behavior 2: Submitting a Pending adhesion request
- **Given** valid `requestedQuotas` on an `Active` campaign with no existing `Pending` request for this partner
- **When** the partner confirms submission (`POST /api/v1/campaigns/{id}/adhesions`)
- **Then** the API creates an `AdhesionRequest` linked to `partner_id` with `status = Pending`, returns `201 Created`, does **not** decrement `remainingQuotas` yet, and the UI switches to the informational pending-request banner.

### Behavior 3: Guardrails for non-Active campaigns, invalid bounds, and duplicate pending requests
- **Given** a campaign is `Draft`/`Closed`, `requestedQuotas` is out of `[1..remainingQuotas]`, or the partner already has a `Pending` request for the campaign
- **When** viewing `/campaigns/:id` or calling `POST /api/v1/campaigns/{id}/adhesions`
- **Then** the UI displays the appropriate warning/info `ui-alert` and disables submission, and the API rejects invalid attempts with `400 Bad Request` or `422 Unprocessable Entity`.

## 4. Business Rules & Invariants
- **BR-01 (Simulation Formulas):**
  - `totalAmount = requestedQuotas * campaign.unitPrice`
  - `incrementalOwnershipPct = round((requestedQuotas / companyTotalAuthorized) * 100, 2)`
  - `projectedTotalOwnershipPct = round(((partnerCurrentQuotas + requestedQuotas) / companyTotalAuthorized) * 100, 2)`
- **BR-02 (Active Campaign & Bounds):** `campaign.status == Active`, `remainingQuotas > 0`, and `1 <= requestedQuotas <= remainingQuotas`.
- **BR-03 (Single Pending Request per Partner/Campaign):** A partner cannot hold more than one open `Pending` adhesion request for the same campaign simultaneously.
- **BR-04 (Deferred Quota Allocation):** Creating a `Pending` request does not mutate `campaign.remainingQuotas` or `CapTableEntry`; mutation occurs only upon Admin approval.

## 5. Interfaces, Data & UI References
- **API Endpoints (`src/Partnership.Api/Endpoints/CampaignEndpoints.cs`):**
  - `GET /api/v1/campaigns/{id:guid}` *(`PartnerOrAdmin`)* -> `200 OK` (`CampaignDetailDto`)
  - `POST /api/v1/campaigns/{id:guid}/adhesions` *(`PartnerOrAdmin` + `partner_id`)* -> `201 Created` (`AdhesionRequestDto`)
- **Core Entity (`src/Partnership.Domain/Campaigns/AdhesionRequest.cs`):** `id`, `campaignId`, `partnerId`, `requestedQuotas`, `unitPrice`, `totalAmount`, `status` (`Pending | Approved | Rejected`), `rejectionReason`, `createdAt`, `updatedAt`.
- **UI Route:** `/campaigns/:id` (`CampaignDetailComponent`), using `ui-card`, `ui-progress`, `ui-alert`, `ui-input`, `ui-button`, and `ui-confirm` (`DESIGN.md` / `src/frontend/COMPONENTS.md`).

## 6. Related Stories (Change History)
| Story | Date / Release | Summary of Delta Applied |
| :--- | :--- | :--- |
| `#30` | `2026-12-08` | Implemented Campaign detail endpoint, adhesion simulator UI, and `POST /api/v1/campaigns/{id}/adhesions`. |
| `#33` | `2026-12-08` | Migrated `adhesion_requests` FK from raw `user_id` to `partner_id` enforced via JWT `partner_id` claim. |
| `#36` | `2026-12-09` | Consolidated baseline Living Feature Spec ahead of `v0.1.0`. |
