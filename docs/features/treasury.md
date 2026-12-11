# Feature: Treasury & Quota Lots

- **Domain:** `treasury`
- **Capability:** `overview`
- **Status:** `Active`
- **Last Synced Story:** `#44`

---

## 1. Purpose & Scope
Controls authorized equity stock at the lot level (`QuotaLot`), allowing `Admin` operators to inspect Treasury and Partner quota lots, register new **Treasury Intakes (Aportes)**, execute audited **Treasury Write-Offs (Baixas)**, and execute **Lot Transfers & Splits** across `Treasury` and `Partner` holders while keeping `CompanyEquity`, `CapTableEntry`, and the Movement Ledger synchronized transactionally.
- **In Scope:** `QuotaLot` domain model (`ParentLotId` lineage) and `quota_lots` table, idempotent baseline seeding from `CompanyEquity` & `CapTableEntries`, `AdminOnly` endpoints (`GET /api/v1/treasury/lots`, `GET /api/v1/treasury/lots/{id}`, `POST /api/v1/treasury/lots/intake`, `POST /api/v1/treasury/lots/{id}/write-off`, `POST /api/v1/treasury/lots/{id}/transfer`), and the `/treasury` Angular workspace view with 4 KPI cards (`Total Authorized`, `In Treasury`, `Distributed`, `Reserved`), filters, and centered `ui-dialog` modals (Intake, Write-Off, Transfer/Split, Lot Details with clickable Lineage).
- **Out of Scope / Boundaries:** Cap Table audit ledger & historical evolution dashboard (owned by [`cap-table.md`](./cap-table.md)), Vesting/Lock-up release engine (planned in `#40`), Partner self-service lot views (planned in `#41`), and dedicated `Treasury` role separation (Wave 3).

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **`Admin` (`AdminOnly` / `adminGuard`)** | View `/treasury`, filter all lots (`Treasury` & `Partner`), inspect lot details/lineage/notes, register Treasury Intakes, perform Treasury Write-Offs, transfer or split Active lots (`Treasury <-> Partner`, `Partner <-> Partner`) | Write-off restricted to `Active` `Treasury` lots; transfer restricted to `Active` lots with `availableQuotas > 0` to a different active holder (`Treasury`-sourced transfers also respect unreserved Treasury limits) |
| **`Partner` & `NewUser`** | No direct access to `/treasury` or `/api/v1/treasury/lots` | Receives `403 Forbidden` on API and redirected by `adminGuard`; `Partner` sees aggregated Treasury totals on `/dashboard` ([`cap-table.md`](./cap-table.md)) |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Admin registers a new Treasury quota intake (Aporte)
- **Given** an authenticated `Admin` is on `/treasury`
- **When** they submit a valid intake (`totalQuotas > 0`, `unitAccountingValue >= 0`, valid `origin`, `acquisitionDate <= today (UTC)`)
- **Then** the API persists a new `Treasury` `QuotaLot` (`status = Active`, `availableQuotas = totalQuotas`), increments `CompanyEquity.TotalAuthorized` by `totalQuotas` in the same transaction, returns `201 Created`, and `/treasury` and `/dashboard` reflect the updated equity.

### Behavior 2: Admin performs a partial or full Treasury quota write-off (Baixa)
- **Given** an `Active` `Treasury` `QuotaLot` has `availableQuotas >= quantity` and aggregate unreserved Treasury (`totalTreasuryAvailable - ReservedByActiveCampaigns`) covers `quantity`
- **When** the `Admin` submits a write-off with a justification (`5..500` chars)
- **Then** `availableQuotas`, `totalQuotas`, and `CompanyEquity.TotalAuthorized` decrease by `quantity`, a timestamped entry `[UTC_ISO] Write-off -{quantity}: {reason}` is appended to `Notes`, `status` transitions to `Cancelled` when `totalQuotas == 0`, and the API returns `200 OK`.

### Behavior 3: Write-off exceeding available or unreserved quotas is rejected
- **Given** `quantity > lot.availableQuotas` OR `quantity > (totalTreasuryAvailable - ReservedByActiveCampaigns)`
- **When** a write-off is submitted
- **Then** the API returns `422 Unprocessable Entity` (`quotalot.insufficient_available` or `treasury.reserved_by_active_campaigns`) and no balances are modified.

### Behavior 4: Write-off on Partner or non-Active lot is rejected
- **Given** a `QuotaLot` has `ownerType == Partner` or `status != Active`
- **When** a write-off is requested
- **Then** the API returns `422 Unprocessable Entity` (`quotalot.not_treasury_lot` or `quotalot.not_active`).

### Behavior 5: Concurrent equity mutation collision returns 409 Conflict
- **Given** two concurrent mutations target the same `QuotaLot` or `CompanyEquity` row
- **When** the second save executes with a stale PostgreSQL `xmin` concurrency token
- **Then** the API returns `409 Conflict` (`treasury.concurrency_conflict`) without corrupting balances.

### Behavior 6: Admin executes full transfer or partial split of a quota lot
- **Given** an `Active` `QuotaLot` (`Treasury` or `Partner`) with `availableQuotas >= quantity` and a different active target holder (`Treasury` or active `Partner`)
- **When** an `Admin` submits `POST /api/v1/treasury/lots/{id}/transfer` with a valid justification (`5..500` chars)
- **Then** if `quantity == totalQuotas` (zero locked/in-negotiation quotas), the lot ownership is reassigned in place (`Transfer` ledger event); otherwise `totalQuotas` and `availableQuotas` decrease by `quantity` and a child `QuotaLot` (`parentLotId = source.id`, inheriting `unitAccountingValue`, `acquisitionDate`, and `origin`) is created for the target holder (`Split` ledger event)
- **And** `CapTableEntry` balances (source/target partners) and an immutable `CapTableLedgerEntry` update atomically in the same transaction; invalid transfers return `400`, `404` (`quotalot.not_found`, `partner.not_found`), `409`, or `422` (`quotalot.not_active`, `quotalot.same_holder`, `quotalot.insufficient_available`, `partner.not_active`, `treasury.reserved_by_active_campaigns`).

## 4. Business Rules & Invariants
- **BR-01 (Lot Balance Invariant):** `available_quotas + locked_quotas + in_negotiation_quotas = total_quotas`, all `>= 0`.
- **BR-02 (Owner-Partner Constraint):** `owner_type = 'Treasury' => partner_id IS NULL`; `owner_type = 'Partner' => partner_id IS NOT NULL`.
- **BR-03 (Intake Guard):** `totalQuotas > 0`, `unitAccountingValue >= 0`, `acquisitionDate <= UTC today`, controlled `QuotaLotOrigin` (`Founding | CapitalIncrease | Buyback | Adjustment | Other`).
- **BR-04 (Write-Off & Campaign Reservation Guard):** Allowed only on `Treasury` + `Active` lots; enforces per-lot `lotFree` (`availableQuotas - Σ(Allocated - Consumed)` over `Draft` + `Active` bound campaigns, returning `422 quotalot.reserved_by_campaign`) and aggregate unreserved Treasury (`totalTreasuryAvailable - ReservedByActiveCampaigns`). Depleted lots from adhesion settlement transition to `QuotaLotStatus.Exhausted` (UI: `Depleted`).
- **BR-05 (Append-Only Write-Off History):** Mandatory justification (`5..500` chars) is appended to `Notes` with UTC timestamp; lot transitions to `Cancelled` only when `totalQuotas == 0`.
- **BR-06 (CompanyEquity & Ledger Sync + Concurrency):** `CompanyEquity.TotalAuthorized` (`>= 0`) and immutable `CapTableLedgerEntry` (`Intake` with `EffectiveDate = AcquisitionDate`, `WriteOff` with `SourceLotId` and reason, `Transfer` and `Split` with `SourceLotId`/`TargetLotId` and unchanged `TotalAuthorized`) update transactionally with `QuotaLot` mutations using PostgreSQL `xmin` optimistic concurrency (`409 Conflict` on collision; zero ledger rows persisted on rollback).
- **BR-07 (No Prototype Scaffolding):** `/treasury` relies exclusively on `/api/v1/treasury/lots` (`MockStateService` and `treasury.mock.ts` stripped prior to `QABacklog`).
- **BR-08 (Transfer & Split Lineage Guard):** Only `availableQuotas` are transferable; in-place reassignment occurs strictly when `quantity == totalQuotas` (otherwise a child lot with `parent_lot_id` is created inheriting `unitAccountingValue`, `acquisitionDate`, and `origin`). `Treasury`-sourced transfers also respect aggregate unreserved Treasury (`totalTreasuryAvailable - ReservedByActiveCampaigns`). `CapTableEntry` rows decrement down to `0` and are never deleted.

## 5. Interfaces, Data & UI References
- **API Endpoints (`src/Partnership.Api/Endpoints/TreasuryEndpoints.cs`, `AdminOnly`):**
  - `GET /api/v1/treasury/lots?ownerType=&status=` -> `200 OK` (`TreasuryLotsResponseDto`: `summary`, `lots[]`)
  - `GET /api/v1/treasury/lots/{id:guid}` -> `200 OK` (`QuotaLotDto` with `parentLotId` & `childLotIds[]`) | `404`
  - `POST /api/v1/treasury/lots/intake` -> `201 Created` (`QuotaLotDto`) | `400` | `409` | `422`
  - `POST /api/v1/treasury/lots/{id}/write-off` -> `200 OK` (`QuotaLotDto`) | `400` | `409` | `422`
  - `POST /api/v1/treasury/lots/{id:guid}/transfer` -> `200 OK` (`LotTransferResultDto`) | `400` | `404` | `409` | `422`
- **Core Entities & Persistence:** `QuotaLot` (`src/Partnership.Domain/Treasury/QuotaLot.cs`, table `quota_lots`, self-FK `parent_lot_id`), `CompanyEquity` (`company_equities`, `total_authorized >= 0`, `xmin`).
- **UI Route & Components:** `/treasury` (`TreasuryComponent`, `adminGuard`), `TreasuryIntakeDialogComponent`, `TreasuryWriteOffDialogComponent`, `TreasuryTransferDialogComponent`, `TreasuryLotDetailDialogComponent` (with clickable Parent/Child Lineage) using `ui-stat-card`, `ui-card`, `ui-table`, `ui-dialog`, `ui-input`, `ui-select`, `ui-combobox`, `ui-datepicker`, `ui-textarea`, `ui-badge`, `ui-button`, `ui-alert`, `ui-empty-state`, `UiConfirmService`, and `UiToastService` (`DESIGN.md` / `src/frontend/COMPONENTS.md`).
