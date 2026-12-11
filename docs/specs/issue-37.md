# Refinement Spec — Issue #37: Quota Lots & Treasury Intake / Write-Off

- **Issue:** `#37` (`wladimir_l_com/partnership#37`)
- **Branch:** `refin/37-quota-lots-treasury`
- **needs-prototype:** `true`
- **Fibonacci Estimate:** `sp:8`
- **Target Living Feature Specs (consolidate in `/dev finish` via `/refin sync 37`):**
  - **New:** `docs/features/treasury.md`
  - **Update:** `docs/features/cap-table.md`, `docs/features/README.md`
- **Out of Scope:** Lot transfer and partial split between holders (`#39`), campaign-to-lot binding (`#39`), audit ledger timeline & historical evolution chart (`#38`), dedicated `Treasury` role separation (Wave 3), and ERP/financial voucher reconciliation (Wave 5).

---

## 1. Persona Journeys & Design Decisions (Locked in `/refin start` + `/grill-me`)

| Topic | Locked Decision |
| :--- | :--- |
| **Access & Visibility** | **`Admin`** (`AdminOnly` / `adminGuard`) has full read/write access on `/treasury`. **`Partner`** only sees aggregated Treasury totals on `/dashboard` (no lot-level details). |
| **Navigation & Landing** | Dedicated sidebar item **"Treasury"** (`/treasury`) displaying **4 KPIs** (`Total Authorized`, `In Treasury`, `Distributed`, `Reserved`) + searchable/filterable `QuotaLot` table. |
| **Table Filtering & Actions** | Displays all `QuotaLot` records with **Owner Type** (`All \| Treasury \| Partner`) and **Status** (`Active \| Exhausted \| Cancelled`) filters. **`Write-Off`** action is enabled only on `Treasury` lots with `availableQuotas > 0`. |
| **Intake (Aporte) Journey** | Single modal/drawer with `totalQuotas` (`> 0`), `unitAccountingValue` (`>= 0`), `acquisitionDate` (defaults to today, `<= today`), controlled `origin` enum (`Founding \| CapitalIncrease \| Buyback \| Adjustment \| Other`), and optional `notes`. |
| **Write-Off (Baixa) Journey** | Partial or full write-off (`1..availableQuotas`) with mandatory `reason`. Reduces both `availableQuotas` and `totalQuotas`. Lot transitions to `Cancelled` only when `totalQuotas == 0`. |
| **Cap Table Sync** | `CompanyEquity.TotalAuthorized` stays transactionally synchronized with active `QuotaLot` totals, with an EF Core migration seeding initial `Treasury` and `Partner` lots from existing `CompanyEquity` and `CapTableEntry` rows. |
| **Working Language** | Story, spec, and UI copy remain in **English**. |

---

## 2. End-to-End Quota Workflow

```mermaid
flowchart LR
    Intake["1. Intake (Aporte) #37"] -->|"Creates Treasury QuotaLot (availableQuotas)"| Treasury["Treasury Stock"]
    Treasury -->|"Write-Off (Baixa) #37"| Cancelled["Cancelled / Reduced"]
    Treasury -->|"Campaign Publish (MVP) / Lot Binding (#39)"| Reserved["Reserved / In Negotiation"]
    Reserved -->|"Adhesion Approved (#31 / #39)"| PartnerLot["Partner QuotaLot & CapTableEntry"]
    Reserved -->|"Campaign Closed / Rejected"| Treasury
    PartnerLot -->|"Vesting / Lock-up Release (#40)"| PartnerUnlocked["Partner Available Quotas"]
    PartnerUnlocked -->|"Transfer / Split (#39)"| OtherPartner["Another Partner Lot"]
    PartnerUnlocked -->|"Buyback (#39)"| Treasury
```

1. **Intake (Aporte — `#37`):** `Admin` registers a new `Treasury` `QuotaLot` (`availableQuotas = totalQuotas`), increasing `Total Authorized` and `In Treasury` (synced transactionally to `CompanyEquity.TotalAuthorized`).
2. **Write-Off (Baixa — `#37`):** `Admin` cancels `1..availableQuotas` from an `Active` `Treasury` lot with a mandatory `reason`.
   - Cannot touch `lockedQuotas` or `inNegotiationQuotas`.
   - Cannot reduce aggregate unreserved Treasury below `ReservedByActiveCampaigns` (pre-`#39` guard).
   - Appends a timestamped entry (`UTC + quantity + reason`) to `QuotaLot.Notes` so prior write-offs are never overwritten prior to `#38`'s audit ledger.
3. **Campaign Reservation & Approval (`MVP` + `#31`, extended by `#39`):**
   - `Admin` publishes campaigns (`Draft -> Active`) up to `availableInTreasury`.
   - `Partner` submits `Pending` `AdhesionRequest`s; `Admin` approves/rejects in `/approvals`.
   - `#39` will bind campaigns directly to `QuotaLot`s (`availableQuotas -> inNegotiationQuotas -> Partner QuotaLot`).
4. **Audit Ledger (`#38`):** Will record every intake, write-off, transfer, and split in a dedicated historical ledger.

---

## 3. Delta on Current Behavior

- **Added:**
  - `QuotaLot` domain entity (`src/Partnership.Domain/Treasury/QuotaLot.cs`) with enums:
    - `QuotaLotOwnerType`: `Treasury = 1`, `Partner = 2`
    - `QuotaLotOrigin`: `Founding = 1`, `CapitalIncrease = 2`, `Buyback = 3`, `Adjustment = 4`, `Other = 5`
    - `QuotaLotStatus`: `Active = 1`, `Exhausted = 2`, `Cancelled = 3`
  - EF Core table `quota_lots` + migration seeding initial `Treasury` and `Partner` lots from existing `CompanyEquity` and `CapTableEntry` records.
  - `AdminOnly` API endpoints under `/api/v1/treasury/lots`:
    - `GET /api/v1/treasury/lots` (with KPI summary + optional `ownerType` and `status` filters)
    - `POST /api/v1/treasury/lots/intake` -> `201 Created`
    - `POST /api/v1/treasury/lots/{id}/write-off` -> `200 OK`
  - Angular route `/treasury` (`TreasuryComponent`, protected by `adminGuard`) + `"Treasury"` sidebar item for `Admin`.
- **Modified:**
  - `CompanyEquity` (`src/Partnership.Domain/CapTable/CompanyEquity.cs`): relax `TotalAuthorized` invariant from `> 0` to `>= 0`; add `ApplyDelta(long delta, DateTimeOffset utcNow)` and optimistic concurrency token (`RowVersion` / `xmin`).
- **Removed:**
  - Reliance on static-only `CompanyEquity` seed as the sole source of authorized equity.

---

## 4. Business Rules & Edge Cases

- **BR-01 (AdminOnly Access):** Only `Admin` can view or mutate `/api/v1/treasury/lots` and `/treasury`. `Partner` and `NewUser` receive `403 Forbidden` on the API and are redirected by `adminGuard` on the frontend.
- **BR-02 (Intake Validation):** `totalQuotas > 0`, `unitAccountingValue >= 0`, `acquisitionDate <= today (UTC)`, valid `QuotaLotOrigin`.
- **BR-03 (Write-Off Target Guard):** Write-off is valid only on `ownerType == Treasury` and `status == Active`. Otherwise returns `422 Unprocessable Entity` with `quotalot.not_treasury_lot` or `quotalot.not_active`.
- **BR-04 (Write-Off Balance & Campaign Guard):** `quantity > 0`, `quantity <= lot.availableQuotas`, and `quantity <= (totalTreasuryAvailable - ReservedByActiveCampaigns)`. Violations return `422 Unprocessable Entity` (`quotalot.insufficient_available` or `treasury.reserved_by_active_campaigns`) with zero balance changes.
- **BR-05 (Mandatory Reason & History Preservation):** Write-off requires non-empty `reason` (min 5 chars). Each write-off appends `[UTC_ISO] Write-off -{quantity}: {reason}` to `QuotaLot.Notes`.
- **BR-06 (Lot Status Transition on Write-Off):** Reduces `availableQuotas` and `totalQuotas` by `quantity`. Transitions `status` to `Cancelled` only when `totalQuotas == 0`.
- **BR-07 (Optimistic Concurrency):** `QuotaLot` and `CompanyEquity` use optimistic concurrency (`xmin` / `RowVersion`) inside a single DB transaction; concurrent collisions return `409 Conflict` (`ProblemDetails`).
- **BR-08 (Zero Authorized Allowed):** `CompanyEquity.TotalAuthorized >= 0` is valid when all unallocated Treasury quotas are written off (`distributed == 0`).

---

## 5. Acceptance Criteria (BDD / Gherkin)

### Scenario 1: Admin registers a new Treasury quota intake (Aporte)
- **Given** an authenticated `Admin` is on `/treasury`
- **When** they submit a valid intake (`totalQuotas > 0`, `unitAccountingValue >= 0`, `origin`, `acquisitionDate <= today`)
- **Then** a new `Treasury` `QuotaLot` (`status = Active`, `availableQuotas = totalQuotas`) is persisted, `CompanyEquity.TotalAuthorized` increases by `totalQuotas`, and `/treasury` + `/dashboard` reflect the updated equity.

### Scenario 2: Admin performs a partial or full Treasury quota write-off (Baixa)
- **Given** an `Active` `Treasury` `QuotaLot` has `availableQuotas >= quantity` and unreserved Treasury covers `quantity`
- **When** the `Admin` submits a write-off with a valid `reason`
- **Then** `availableQuotas` and `totalQuotas` decrease by `quantity`, `CompanyEquity.TotalAuthorized` decreases by `quantity`, the reason is appended to `Notes`, and `status` becomes `Cancelled` if `totalQuotas == 0`.

### Scenario 3: Write-off exceeding available or unreserved quotas is rejected
- **Given** a `Treasury` `QuotaLot` has `availableQuotas < quantity` OR `totalTreasuryAvailable - ReservedByActiveCampaigns < quantity`
- **When** the `Admin` attempts the write-off
- **Then** the API returns `422 Unprocessable Entity` and no balances are modified.

### Scenario 4: Write-off on Partner lot or non-Active lot is rejected
- **Given** a `QuotaLot` with `ownerType == Partner` or `status != Active`
- **When** a write-off is requested
- **Then** the API returns `422 Unprocessable Entity` (`quotalot.not_treasury_lot` or `quotalot.not_active`).

### Scenario 5: Concurrent write-off collision returns 409 Conflict
- **Given** two concurrent write-off requests target the same `QuotaLot`
- **When** the second request commits with a stale concurrency token
- **Then** the API returns `409 Conflict` (`ProblemDetails`) without corrupting balances.
