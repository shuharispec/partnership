# Refinement Spec — Issue #39: Lot Transfer & Split

- **Issue:** `#39` (`wladimir_l_com/partnership#39`)
- **Branch:** `refin/39-lot-transfer-split-campaign-binding`
- **needs-prototype:** `true`
- **Fibonacci Estimate:** `sp:8`
- **Target Living Feature Specs (consolidate in `/dev finish` via `/refin sync 39`):**
  - **Update:** `docs/features/treasury.md`, `docs/features/cap-table.md`
- **Split-off Story:** Campaign-to-Lot Binding & Lot-Backed Adhesion Settlement → `docs/specs/campaign-lot-binding.md` (new issue, depends on `#39`).
- **Out of Scope:** Campaign-to-lot binding and adhesion settlement against lots (split-off story), Partner-initiated secondary market offers, ROFR, negotiated transfer prices (Wave 2), Vesting/Lock-up release schedules (`#40`), Partner self-service views (`#41`), dedicated `Treasury` role (Wave 3).
- **Baseline:** `#37` + `#38` are `Done` on `origin/dev` (not yet on `main`). The delivery branch `feature/39-*` must be cut after `#37`/`#38` are promoted to `main`, or the dependency must be recorded explicitly at `/dev start 39`.

---

## 1. Locked Decisions (`/refin start 39`)

| Topic | Locked Decision |
| :--- | :--- |
| **Transfer Directions** | All three: `Treasury → Partner`, `Partner → Partner`, `Partner → Treasury`. |
| **Cap Table & Ledger Sync** | Every transfer atomically updates `CapTableEntry` (when Partner ownership changes) and appends one immutable `CapTableLedgerEntry` in the same transaction. |
| **Event Type Mapping** | Full in-place reassignment → `Transfer`; partial transfer creating a child lot → `Split`. |
| **Full vs. Partial** | In-place reassignment **only** when `quantity == totalQuotas` (which implies `lockedQuotas == 0 && inNegotiationQuotas == 0`). Any other valid quantity (including all `availableQuotas` while locked/in-negotiation balances remain) creates a **child lot**. |
| **Lineage** | Child lot persists `ParentLotId` (`Guid?`) and inherits `UnitAccountingValue`, `AcquisitionDate`, and `Origin` from the parent. |
| **Justification** | Mandatory `reason` (`5..500` chars), mirroring Write-Off (`BR-05`), appended to `Notes` on source (and child) lot. |
| **Transfer Price** | None. Transfers are ownership movements at accounting value; ledger `UnitValue = source.UnitAccountingValue`. |

---

## 2. Domain Model Delta (`src/Partnership.Domain/`)

### 2.1 `QuotaLot` (`Treasury/QuotaLot.cs`)
- **Added property:** `ParentLotId` (`Guid?`, self-FK `quota_lots.id`, `ON DELETE RESTRICT`, indexed `ix_quota_lots_parent_lot_id`).
- **Added method:** `TransferFull(QuotaLotOwnerType targetOwnerType, Guid? targetPartnerId, string reason, DateTimeOffset utcNow)`
  - Reassigns `OwnerType` / `PartnerId` in place; appends `[UTC_ISO] Transfer {qty} {fromHolder} -> {toHolder}: {reason}` to `Notes`.
- **Added method:** `Split(long quantity, QuotaLotOwnerType targetOwnerType, Guid? targetPartnerId, string reason, DateTimeOffset utcNow) : QuotaLot`
  - Decrements `AvailableQuotas` and `TotalQuotas` by `quantity`; returns a new `Active` child lot (`TotalQuotas = AvailableQuotas = quantity`, `LockedQuotas = InNegotiationQuotas = 0`, `ParentLotId = this.Id`, inherited `UnitAccountingValue` / `AcquisitionDate` / `Origin`).
  - Appends `[UTC_ISO] Split -{qty} -> child {childId} ({toHolder}): {reason}` to the source `Notes`; child `Notes = [UTC_ISO] Split from {sourceId}: {reason}`.
- **Shared guards (domain errors → `422`):**
  - `quotalot.not_active` — source `Status != Active`.
  - `quotalot.invalid_transfer_quantity` — `quantity <= 0`.
  - `quotalot.insufficient_available` — `quantity > AvailableQuotas`.
  - `quotalot.same_holder` — target owner/partner equals current owner/partner.
  - `quotalot.invalid_transfer_reason` — trimmed reason outside `5..500`.
  - `quotalot.partner_empty` — `targetOwnerType == Partner && targetPartnerId is null/empty`.
- **Invariants preserved:** `BR-01` (balance), `BR-02` (owner-partner constraint) on both source and child.

### 2.2 `CapTableEntry` (`CapTable/CapTableEntry.cs`)
- **Added method:** `RemoveQuotas(long delta, DateTimeOffset utcNow)` — `delta > 0` and `delta <= Quotas` (`captable.insufficient_quotas`). Row is kept at `Quotas = 0` (no deletion; preserves history and FK integrity).

### 2.3 `CapTableLedgerEntry` (`CapTable/CapTableLedgerEntry.cs`)
- **Added factory:** `CreateLotTransfer(CapTableLedgerEventType eventType /* Transfer | Split */, Guid sourceLotId, Guid targetLotId, Guid? partnerId, long quantity, decimal unitValue, ..., totalAuthorizedBefore, distributedBefore, reason, occurredAt)` with `ReferenceType = "LotTransfer"` and `ReferenceId = sourceLotId`.
- **Snapshot rules (`TotalAuthorized` never changes):**

| Direction | `InTreasury` | `Distributed` | `PartnerId` on entry |
| :--- | :--- | :--- | :--- |
| `Treasury → Partner` | `-qty` | `+qty` | target partner |
| `Partner → Treasury` | `+qty` | `-qty` | source partner |
| `Partner → Partner` | unchanged | unchanged | target partner (source partner recorded in `Notes`) |

---

## 3. Application Delta (`src/Partnership.Application/Treasury/`)

### 3.1 `TransferQuotaLotCommand` (+ validator + handler)
```csharp
public sealed record TransferQuotaLotCommand(
    Guid LotId,
    long Quantity,
    string TargetOwnerType,   // "Treasury" | "Partner"
    Guid? TargetPartnerId,
    string Reason,
    Guid? ActorUserId = null,
    string? ActorEmail = null);
```
- **Validator (`400 ValidationProblem`):** `LotId` not empty, `Quantity > 0`, `TargetOwnerType ∈ {Treasury, Partner}`, `TargetPartnerId` required iff `Partner`, `Reason` length `5..500`.
- **Handler flow (single unit of work, `xmin` concurrency):**
  1. Load source lot (`quotalot.not_found` → `404`).
  2. If target is `Partner`: verify partner exists and is an active `Partner` (`partner.not_found` → `404`, `partner.not_active` → `422`).
  3. If source is `Treasury`: enforce aggregate unreserved Treasury guard (same as Write-Off): `quantity <= totalTreasuryAvailable - ReservedByActiveCampaigns` (`treasury.reserved_by_active_campaigns` → `422`).
  4. `quantity == lot.TotalQuotas` → `TransferFull`; otherwise → `Split` + `AddLotAsync(child)`.
  5. Sync `CapTableEntry`: `RemoveQuotas` on source partner (if Partner), `AddQuotas` / create (`CapTablePartnerType.Ativo`) on target partner (if Partner).
  6. Append ledger entry (`Transfer` or `Split`) with `Before`/`After` snapshots.
  7. `SaveChangesAsync` → `ConcurrencyConflictException` maps to `409`.
- **Returns:** `LotTransferResultDto { sourceLot: QuotaLotDto, targetLot: QuotaLotDto, eventType: "Transfer" | "Split", ledgerEntryId }` (for full transfer, `sourceLot.id == targetLot.id`).

### 3.2 `QuotaLotDto` Delta
- **Added fields:** `parentLotId` (`Guid?`), `childLotIds` (`Guid[]`, populated only on lot detail endpoint).

---

## 4. REST API Contract (`TreasuryEndpoints.cs`, `AdminOnly`)

### 4.1 `POST /api/v1/treasury/lots/{id:guid}/transfer`
Request:
```json
{
  "quantity": 40,
  "targetOwnerType": "Partner",
  "targetPartnerId": "uuid",
  "reason": "Founder allocation to new partner"
}
```
Responses:
- `200 OK` → `LotTransferResultDto`
- `400 Bad Request` → `ValidationProblem` (shape errors)
- `404 Not Found` → lot or target partner not found
- `409 Conflict` → `treasury.concurrency_conflict`
- `422 Unprocessable Entity` → `quotalot.not_active | quotalot.insufficient_available | quotalot.same_holder | partner.not_active | treasury.reserved_by_active_campaigns`

### 4.2 `GET /api/v1/treasury/lots/{id:guid}` *(lot detail)*
- **Added fields:** `parentLotId`, `childLotIds[]` for lineage rendering.

---

## 5. UI Delta (`/treasury`, `adminGuard`) — Prototype First

- **Lot table row action:** `Transfer` (visible for `Active` lots with `availableQuotas > 0`).
- **`TreasuryTransferDialogComponent` (`ui-dialog`):**
  - Read-only source summary (holder, total / available / locked / in-negotiation, unit value, origin, acquisition date).
  - `Target holder` (`ui-select`: `Treasury` | `Partner`) + `Partner` (`ui-combobox`, excludes current holder).
  - `Quantity` (`ui-input` number, `1..availableQuotas`) with live outcome hint:
    - `quantity == totalQuotas` → **"Full transfer — lot ownership will be reassigned."**
    - otherwise → **"Partial transfer — a new lot of {qty} quotas will be created for {target}; source keeps {total - qty}."**
  - `Reason` (`ui-textarea`, `5..500`, counter).
  - Confirm via `UiConfirmService`; success via `UiToastService`; `422`/`409` surfaced inline with `ui-alert`.
- **`TreasuryLotDetailDialogComponent`:** new **Lineage** section — parent lot link and child lots list (`ui-table` mini), plus `Notes` history.
- **Filters:** existing owner/status filters unchanged.

---

## 6. Acceptance Criteria (Gherkin — mirrors Kanban issue)

### Scenario 1: Partial transfer splits a lot into two
- **Given** an `Active` `Treasury` lot with `totalQuotas = 100`, `availableQuotas = 100`, and unreserved Treasury `>= 40`
- **When** an `Admin` transfers `40` quotas to `Partner P` with a valid reason
- **Then** the source lot becomes `total = available = 60`, a child `Partner P` lot (`total = 40`, `parentLotId = source`, inherited unit value/acquisition date/origin) is created, `P`'s `CapTableEntry` increases by `40`, and a `Split` ledger entry records `InTreasury -40` / `Distributed +40` — all atomically.

### Scenario 2: Full transfer reassigns ownership in place
- **Given** an `Active` `Partner A` lot with `totalQuotas = availableQuotas = 100`
- **When** an `Admin` transfers `100` quotas to `Partner B`
- **Then** the same lot now belongs to `B` (no new lot), `A`'s `CapTableEntry` decreases by `100`, `B`'s increases by `100`, and a `Transfer` ledger entry is recorded with unchanged `InTreasury`/`Distributed` snapshots.

### Scenario 3: Transferring all available quotas of a partially locked lot splits
- **Given** a `Partner A` lot with `total = 100`, `available = 70`, `locked = 30`
- **When** an `Admin` transfers `70` quotas to `Treasury`
- **Then** a child `Treasury` lot of `70` is created, the source keeps `total = 30` (`available = 0`, `locked = 30`), `A`'s `CapTableEntry` decreases by `70`, and a `Split` ledger entry records `InTreasury +70` / `Distributed -70`.

### Scenario 4: Invalid transfers are rejected without side effects
- **Given** any lot
- **When** the transfer quantity exceeds `availableQuotas`, the target equals the current holder, the source lot is not `Active`, or a `Treasury` source would consume quotas reserved by `Active` campaigns
- **Then** the API returns `422` with the matching code and no lot, Cap Table, or ledger row is modified.

### Scenario 5: Concurrent mutation returns 409
- **Given** two simultaneous mutations on the same lot
- **When** the second save runs with a stale `xmin`
- **Then** the API returns `409 Conflict` (`treasury.concurrency_conflict`) and balances remain consistent.

---

## 7. Business Rules & Edge Cases
- **BR-T1:** Only `availableQuotas` are transferable; `lockedQuotas` and `inNegotiationQuotas` stay on the source lot.
- **BR-T2:** In-place reassignment only when `quantity == totalQuotas`; otherwise split.
- **BR-T3:** Child lots inherit `UnitAccountingValue`, `AcquisitionDate`, `Origin`, and store `ParentLotId`; lineage depth is unbounded.
- **BR-T4:** `TotalAuthorized` / `CompanyEquity` never change on transfer.
- **BR-T5:** `CapTableEntry` rows are decremented to `0` but never deleted.
- **BR-T6:** `Treasury`-sourced transfers respect the aggregate reservation of `Active` campaigns (refined to per-lot reservation in the split-off binding story).
- **Known limitation (resolved by split-off story):** Quotas a partner received via adhesion approval on `dev` today have no backing `Partner` lot (approval does not create lots yet), so they are not transferable until the binding/settlement story backfills them.

---

## 8. Test Plan
- **Unit (`Partnership.UnitTests`):** `QuotaLot.TransferFull` / `Split` guards and invariants; `CapTableEntry.RemoveQuotas`; `CapTableLedgerEntry.CreateLotTransfer` snapshot math for all 3 directions.
- **Integration (`Partnership.IntegrationTests`, PostgreSQL):** endpoint `200/400/404/409/422`, atomic rollback (zero ledger rows on failure), `xmin` collision.
- **Frontend (Vitest):** transfer dialog outcome-hint logic and validation.
- **E2E (Playwright):** `/treasury` partial transfer → lineage visible in lot detail → Movement Ledger shows `Split` entry on `/dashboard`.
