# Feature: Adhesion Approval Queue

- **Domain:** `campaigns`
- **Capability:** `approval-queue`
- **Status:** `Active`
- **Last Synced Story:** `#44`

---

## 1. Purpose & Scope
Allows Partnership Managers (`Admin`) to review, approve, or reject `Pending` partner quota adhesion requests on `/approvals`, ensuring only validated adhesions debit `campaign.remainingQuotas` and update the company **Cap Table** atomically.
- **In Scope:** Global approval queue summary KPIs (`Pending Approvals`, `Pending Quotas`, `Pending Investment`, `Approved Requests`), search and status/campaign filters, atomic `Approve` confirmation (`AdhesionRequest` + `Campaign.ReserveQuotas` + `CapTableEntry` upsert), `Reject` dialog with mandatory justification, and full-flow Playwright E2E coverage (`Campaign -> Adhesion -> Approval -> Cap Table`).
- **Out of Scope / Boundaries:** Campaign creation/publication (owned by [`management.md`](./management.md)), partner adhesion simulation/submission (owned by [`adhesion-simulator.md`](./adhesion-simulator.md)), bank reconciliation, contract/minute generation, email notifications, and partial quota approval.

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **`Admin` (`AdminOnly` / `adminGuard`)** | List approval queue, filter by status/campaign/search, approve `Pending` requests on `Active` campaigns, reject `Pending` requests with justification | Cannot approve if campaign is not `Active`, `requestedQuotas > remainingQuotas`, or request is not `Pending` (`422`) |
| **`Partner` & `NewUser`** | None | API returns `403 Forbidden`; Angular `adminGuard` redirects `/approvals` to `/dashboard` |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Approving a Pending adhesion request atomically settles lots, Campaign, and Cap Table
- **Given** an `Active` campaign with `remainingQuotas >= requestedQuotas` and a `Pending` adhesion request
- **When** an `Admin` confirms **Approve** in `/approvals` (`POST /api/v1/adhesions/{id}/approve`)
- **Then** the request transitions to `Approved`, `campaign.remainingQuotas` decreases by `requestedQuotas`, bound Treasury lots (or unreserved Treasury lots FIFO for unbound campaigns) are debited (`Exhausted` / `Depleted` when `0`), `Partner` child lot(s) are created (`UnitAccountingValue = campaign.UnitPrice`, `AcquisitionDate = approval UTC date`, `ParentLotId`), the partner's `CapTableEntry` increases by `requestedQuotas`, and one `AdhesionAllocation` ledger entry per source-lot slice (`SourceLotId`, `TargetLotId`) is appended within a single database transaction.

### Behavior 2: Rejecting a Pending request requires justification and preserves Cap Table
- **Given** a `Pending` adhesion request (on an `Active` or `Closed` campaign)
- **When** an `Admin` submits a rejection without a valid reason (`3..500` chars)
- **Then** the UI blocks submission and `POST /api/v1/adhesions/{id}/reject` returns `400 Bad Request` (`ValidationProblem`)
- **When** a valid justification is provided
- **Then** the request transitions to `Rejected` with `rejectionReason` stored, and neither `campaign.remainingQuotas` nor `CapTableEntry` is modified.

### Behavior 3: Guardrails for insufficient campaign balance, non-Pending items, and unauthorized access
- **Given** `requestedQuotas > campaign.remainingQuotas`, a `Closed` campaign on approval, or an already processed (`Approved`/`Rejected`) request
- **When** `POST /api/v1/adhesions/{id}/approve` (or `/reject` on non-Pending) is called
- **Then** the API returns `422 Unprocessable Entity` (`campaign.insufficient_quotas`, `campaign.not_active`, or `adhesion.not_pending`) with zero partial persistence, and `Partner` requests return `403 Forbidden`.

## 4. Business Rules & Invariants
- **BR-01 (Admin-Only Access):** Queue listing, approval, and rejection require `AdminOnly` authorization (`adminGuard` in UI).
- **BR-02 (Single State Transition):** Only `Pending` requests can transition to `Approved` or `Rejected`.
- **BR-03 (Atomic Lot-Backed Approval Settlement):** Approval updates `Campaign.RemainingQuotas`, `CampaignLot.ConsumedQuotas`, `QuotaLot` balances (creating `Partner` child lots and marking depleted Treasury lots `Exhausted`), `AdhesionRequest.Status`, `CapTableEntry.Quotas`, and appends one immutable `AdhesionAllocation` `CapTableLedgerEntry` per source-lot slice ([`cap-table.md`](../cap-table.md)) in one unit-of-work transaction (`SaveChangesAsync`).
- **BR-04 (Mandatory Rejection Reason):** Rejection requires a trimmed reason between `3` and `500` characters (`AdhesionRequest.MinRejectionReasonLength`..`MaxRejectionReasonLength`) and is permitted even after a campaign is `Closed`.
- **BR-05 (FIFO Queue Ordering):** `Pending` requests appear first ordered by `CreatedAt ASC`, followed by processed requests ordered by `UpdatedAt DESC`.

## 5. Interfaces, Data & UI References
- **API Endpoints (`src/Partnership.Api/Endpoints/AdhesionEndpoints.cs`):**
  - `GET /api/v1/adhesions?status=&campaignId=&search=` *(`AdminOnly`)* -> `200 OK` (`AdhesionQueueSummaryDto`)
  - `POST /api/v1/adhesions/{id:guid}/approve` *(`AdminOnly`)* -> `200 OK` (`AdhesionQueueItemDto`)
  - `POST /api/v1/adhesions/{id:guid}/reject` *(`AdminOnly`)* -> `200 OK` (`AdhesionQueueItemDto`)
- **Core Entities:** `AdhesionRequest` (`Approve`, `Reject`), `Campaign` (`ReserveQuotas`), `CapTableEntry` (`AddQuotas`, `Create`).
- **UI Route:** `/approvals` (`ApprovalsComponent` + `RejectAdhesionDialogComponent`), using `ui-stat-card`, `ui-card`, `ui-input`, `ui-select`, `ui-table`, `ui-badge`, `ui-button`, `ui-dialog`, `ui-textarea`, `UiConfirmService`, `UiToastService`, and `ui-alert` (`DESIGN.md` / `src/frontend/COMPONENTS.md`).
- **E2E Suite:** `src/frontend/e2e/mvp-full-flow.spec.ts`.
