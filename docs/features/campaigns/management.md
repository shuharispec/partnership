# Feature: Campaign Management (Listing, Creation & Lifecycle)

- **Domain:** `campaigns`
- **Capability:** `management`
- **Status:** `Active`
- **Last Synced Story:** `#44`

---

## 1. Purpose & Scope
Allows Partnership Managers (`Admin`) to list, filter, create, edit (`Draft`), publish (`Active`), and close (`Closed`) quota subscription campaigns, while allowing `Partner` users to browse available campaigns on `/campaigns`.
- **In Scope:** Campaign summary KPIs, search & status filter (`All | Draft | Active | Closed`), Create/Edit `Draft` drawer, treasury quota validation, and `Publish` / `Close` confirmation flows.
- **Out of Scope / Boundaries:** Campaign detail view and adhesion simulation (owned by [`adhesion-simulator.md`](./adhesion-simulator.md)), approval queue processing (owned by [`approval-queue.md`](./approval-queue.md)).

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **`Admin` (`AdminOnly`)** | List, filter, create (`Draft`), edit (`Draft`), publish (`Active`), close (`Closed`), open details | Cannot edit financial/quota terms once `Active` or `Closed` |
| **`Partner` (`PartnerOrAdmin`)** | List, filter, and open campaign details (`/campaigns/:id`) | Create, Edit, Publish, and Close mutations return `403 Forbidden` and are hidden in UI |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Listing and filtering campaigns with treasury context
- **Given** an authenticated `Admin` or `Partner` opens `/campaigns`
- **When** `GET /api/v1/campaigns` is called with optional `search` and `status` filters
- **Then** the UI displays the matching campaigns, KPI summary cards (total campaigns, active campaigns, quotas offered), and available treasury quota context.

### Behavior 2: Creating or editing a Draft campaign within treasury limits (bound or unbound)
- **Given** an `Admin` submits a new or `Draft` campaign (`POST /api/v1/campaigns` or `PUT /api/v1/campaigns/{id}`) with optional `lotAllocations`
- **When** `endDate >= startDate`, `totalQuotas > 0`, `unitPrice > 0`, and either unbound `totalQuotas <= availableInTreasury` (excluding `Draft` + `Active` bound reservations) OR bound `Σ allocatedQuotas == totalQuotas` against `Active` `Treasury` lots with sufficient `lotFree`
- **Then** the campaign is persisted with status `Draft` (`remainingQuotas = totalQuotas`) and `CampaignLot` bindings (empty `lotAllocations: []` unbinds all lots), returning `201 Created` or `200 OK`; invalid bounds return `400 Bad Request` or `422 Unprocessable Entity` (`campaign.lot_allocation_mismatch`, `campaign.lot_not_treasury`, `campaign.lot_not_active`, `campaign.lot_insufficient_free`).

### Behavior 3: Publishing and closing a campaign
- **Given** an `Admin` confirms **Publish** on a `Draft` campaign (`POST /api/v1/campaigns/{id}/publish`) or **Close** on an `Active` campaign (`POST /api/v1/campaigns/{id}/close`)
- **When** the transition preconditions hold (including aggregate `availableInTreasury` and per-lot `lotFree` revalidation on publish)
- **Then** the campaign transitions `Draft -> Active` (locking further edits) or `Active -> Closed` (releasing any unconsumed lot reservations), and the UI shows `UiToastService` feedback.

## 4. Business Rules & Invariants
- **BR-01 (Treasury & Lot Reservation Validation):** `totalQuotas <= availableInTreasury` (where `Draft` + `Active` bound reservations reduce the unbound pool) is enforced on create, update, and publish. Bound campaigns additionally enforce `Σ (AllocatedQuotas - ConsumedQuotas) == RemainingQuotas`.
- **BR-02 (Immutability After Publish):** Only `Draft` campaigns may be edited; `Active` campaigns only allow `Close` and viewing details; `Closed` campaigns are read-only.
- **BR-03 (Valid Period & Financials):** `endDate >= startDate`, `totalQuotas > 0`, `unitPrice > 0`, `vestingMonths >= 0`, `lockUpMonths >= 0`.
- **BR-04 (Destructive/State-Change Confirmation):** `Publish` and `Close` actions require explicit confirmation via `UiConfirmService`.

## 5. Interfaces, Data & UI References
- **API Endpoints (`src/Partnership.Api/Endpoints/CampaignEndpoints.cs`):**
  - `GET /api/v1/campaigns?search=&status=` *(`PartnerOrAdmin`)* -> `200 OK` (`CampaignsSummaryDto`)
  - `POST /api/v1/campaigns` *(`AdminOnly`)* -> `201 Created` (`CampaignDto`)
  - `PUT /api/v1/campaigns/{id:guid}` *(`AdminOnly`)* -> `200 OK` (`CampaignDto`)
  - `POST /api/v1/campaigns/{id:guid}/publish` *(`AdminOnly`)* -> `200 OK` (`CampaignDto`)
  - `POST /api/v1/campaigns/{id:guid}/close` *(`AdminOnly`)* -> `200 OK` (`CampaignDto`)
- **Core Entities:** `Campaign` (`id`, `name`, `startDate`, `endDate`, `totalQuotas`, `remainingQuotas`, `unitPrice`, `vestingMonths`, `lockUpMonths`, `status`, `isLotBound`, `boundLotCount`), `CampaignLot` (`campaign_id`, `quota_lot_id`, `allocated_quotas`, `consumed_quotas`).
- **UI Route:** `/campaigns` (`CampaignsComponent`) & `/campaigns/:id` (`CampaignDetailComponent` Bound Treasury Lots panel).
