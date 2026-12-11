# Refinement Spec — Issue #38: Cap Table Ledger & Historical Evolution

- **Issue:** `#38` (`wladimir_l_com/partnership#38`)
- **Branch:** `refin/38-cap-table-ledger-history`
- **needs-prototype:** `true`
- **Fibonacci Estimate:** `sp:8`
- **Target Living Feature Specs (consolidate in `/dev finish` via `/refin sync 38`):**
  - **Update:** `docs/features/cap-table.md`, `docs/features/treasury.md`, `docs/features/campaigns/approval-queue.md`
  - **UI Dictionary Update:** `src/frontend/COMPONENTS.md` (new `ui-evolution-chart` primitive)
- **Out of Scope:** PDF/Excel accounting export and bank reconciliation (Wave 5), Lot transfer/split execution and campaign-to-lot binding (`#39` — schema enum & nullable lot references are provisioned here), Vesting/Lock-up schedules (`#40`), and Partner Self-Service Portal `/my-quotas` (`#41`).

---

## 1. Persona Journeys & Design Decisions (Locked in `/refin start` + `/grill-me`)

| Topic | Locked Decision |
| :--- | :--- |
| **Access & Visibility** | **`Admin` and `Partner` (`PartnerOrAdmin` / `workspaceGuard`)** both have full read access to the Historical Equity Evolution chart and the full Movement Ledger on `/dashboard` (corporate Share Register / `LivroRegistro` transparency model). `NewUser` receives `403 Forbidden` on API and is redirected to `/pending-activation`. |
| **Audit Timeline vs. Backdated Intake** | Strictly **append-only by recording timestamp** (`OccurredAt = DateTimeOffset.UtcNow`), keeping post-event balance snapshots immutable. Backdated Treasury intakes (`AcquisitionDate <= today` from `#37`) store `EffectiveDate` (`DateOnly?`) as informational audit metadata without rewriting historical snapshots. |
| **Actor Attribution** | Equity mutation handlers store `ActorUserId` (`Guid?`) plus an **immutable `ActorDisplayName` snapshot** resolved from `Person.FullName` (fallback to JWT `email` claim, or `"System Seed"` for baseline backfill). |
| **`/dashboard` Layout & Cross-Navigation** | Keep the **3 Executive KPI cards** (`Total Authorized`, `In Treasury`, `Distributed`) always visible at the top, followed by `ui-tabs` with **2 tabs**: **(1) Overview** (Donut Chart + Shareholder Table grid, with the **Historical Equity Evolution Chart** full-width below) and **(2) Movement Ledger** (lazy-loaded filter bar + paginated `ui-table`). Clicking an active day point on the evolution chart navigates directly to the **Movement Ledger** tab pre-filtered to that exact date (`from = date, to = date`). |
| **Chart Primitive & Curve Semantics** | New **pure-SVG** `ui-evolution-chart` primitive (`src/app/shared/ui/ui-evolution-chart.component.ts` + pure geometry/scale utility with Vitest coverage, zero external chart libraries, 100% FOSS), using a **step-after curve (`stepped` path)** with subtle translucent area fill, interactive crosshair tooltip (exact quotas, `%`, and day event count), clickable legend toggles, and range presets (`30D` \| `90D` \| `12M` \| `All`, default `90D`). Tokens: **Total Authorized** (`#FFBB00`), **In Treasury** (`#213946`), **Distributed** (`#2F7D12`). |
| **Ledger Filters & Full CSV Export** | Filter bar combines **Event Type** (`ui-select`), **Partner** (`ui-combobox`), **Date Range** (`ui-datepicker` range), and **Search** (`ui-input` matching partner, actor, reference, or notes). Clicking **Export CSV** triggers `exportRequested` on `ui-table` to download **all matching filtered rows (up to 1,000 rows)** via `GET /api/v1/cap-table/ledger/export` (RFC 4180 UTF-8 BOM CSV). |
| **Audit Detail Drawer** | Clicking a ledger row (or its **Details** action) opens a **`ui-drawer`** displaying complete audit metadata: event badge, `OccurredAt` & `EffectiveDate`, `ActorDisplayName`, `Before -> After` balance breakdown (`Total Authorized`, `In Treasury`, `Distributed`), `UnitValue`, full `Notes`, and `SourceLotId` / `TargetLotId` / `ReferenceId` with one-click copy-ID buttons. |
| **Resilience & Language** | **Isolated loading/error/retry states** per widget/tab (chart failure never hides KPIs/Donut; Movement Ledger loads lazily on tab activation). Standardize all `/dashboard` copy (and `src/frontend/e2e/dashboard.spec.ts`) to **English**, matching `/treasury` and `/approvals`. |
| **Baseline Backfill & Dev Seed** | Idempotent startup seeding in `CapTableSeeder`: when `cap_table_ledger_entries` is empty, generate baseline `Intake` (`Founding`) and initial partner `AdhesionAllocation` entries matching existing `CompanyEquity` / `CapTableEntries` (staggered historical dates in dev seed so the evolution chart renders a realistic step curve immediately in `Local`/`Dev`). |

---

## 2. End-to-End Ledger & Historical Evolution Flow

```mermaid
flowchart LR
    Intake["1. Treasury Intake (#37)<br/>POST /api/v1/treasury/lots/intake"] -->|"Same DB Tx + Actor + EffectiveDate"| Ledger[("cap_table_ledger_entries<br/>(Append-Only + Post-Event Balances)")]
    WriteOff["2. Treasury Write-Off (#37)<br/>POST /api/v1/treasury/lots/{id}/write-off"] -->|"Same DB Tx + Actor + Reason"| Ledger
    Adhesion["3. Adhesion Approval (#31)<br/>POST /api/v1/adhesions/{id}/approve"] -->|"Same DB Tx + Actor + Partner"| Ledger
    Future39["Lot Transfer / Split (#39)<br/>(Schema-Ready Enum)"] -.->|"Future Wave 1"| Ledger
    Ledger -->|"GET /api/v1/cap-table/evolution"| Chart["4. /dashboard — Overview Tab<br/>ui-evolution-chart (Step-After SVG)"]
    Chart -.->|"Click active day point<br/>(pre-filters from=date, to=date)"| Table
    Ledger -->|"GET /api/v1/cap-table/ledger<br/>+ /ledger/export (CSV <= 1000)"| Table["5. /dashboard — Movement Ledger Tab<br/>Filters (Type, Partner, Range, Search) + ui-table"]
    Table -->|"Click row / Details"| Drawer["Audit Detail ui-drawer<br/>(Before -> After, Notes, Copy IDs)"]
```

---

## 3. Domain Model & Persistence Contract

### 3.1 `CapTableLedgerEventType` (`src/Partnership.Domain/CapTable/CapTableLedgerEntry.cs`)
- `Intake = 1` — Treasury quota intake (`TotalAuthorized += qty`, `InTreasury += qty`)
- `WriteOff = 2` — Treasury quota write-off (`TotalAuthorized -= qty`, `InTreasury -= qty`)
- `AdhesionAllocation = 3` — Approved partner adhesion (`InTreasury -= qty`, `Distributed += qty`)
- `Transfer = 4` — Lot ownership transfer *(reserved for `#39`)*
- `Split = 5` — Partial lot transfer / split *(reserved for `#39`)*

### 3.2 `CapTableLedgerEntry` (Append-Only Entity)
Immutable domain entity (private setters, static factory methods, zero mutating methods):
- `Id` (`Guid`, PK)
- `SequenceNumber` (`long`, PostgreSQL `GENERATED BY DEFAULT AS IDENTITY`, deterministic tie-breaker for same-timestamp events)
- `EventType` (`CapTableLedgerEventType`, stored as `varchar(32)`)
- `OccurredAt` (`DateTimeOffset`, UTC recording timestamp — monotonic audit clock)
- `EffectiveDate` (`DateOnly?`, optional business date — populated with `AcquisitionDate` on `Intake`)
- `ActorUserId` (`Guid?`, nullable only for system seed/backfill)
- `ActorDisplayName` (`string`, max `200` chars; immutable snapshot from `Person.FullName`, fallback to JWT `email`, or `"System Seed"`)
- `SourceLotId` (`Guid?`, nullable FK -> `quota_lots.id`, `ON DELETE RESTRICT`; `null` for `AdhesionAllocation` until `#39` binds campaigns to lots)
- `TargetLotId` (`Guid?`, nullable FK -> `quota_lots.id`, `ON DELETE RESTRICT`; populated on `Intake` and future `Transfer`/`Split`)
- `PartnerId` (`Guid?`, nullable FK -> `partners.id`, `ON DELETE RESTRICT`; populated on `AdhesionAllocation` and partner-facing events)
- `Quantity` (`long`, strictly `> 0`)
- `UnitValue` (`decimal?`, `numeric(18,4)`, `>= 0` when present)
- `ReferenceType` (`string`, max `50` chars: `"QuotaLot"`, `"AdhesionRequest"`, `"SeedBaseline"`, `"LotTransfer"`)
- `ReferenceId` (`Guid?`, nullable)
- `Notes` (`string?`, max `1000` chars)
- **Before & After Balance Snapshots (Non-Negative Invariant):**
  - `TotalAuthorizedBefore` (`long >= 0`), `InTreasuryBefore` (`long >= 0`), `DistributedBefore` (`long >= 0`)
  - `TotalAuthorizedAfter` (`long >= 0`), `InTreasuryAfter` (`long >= 0`), `DistributedAfter` (`long >= 0`)
  - **Invariants:** `InTreasuryBefore + DistributedBefore == TotalAuthorizedBefore` AND `InTreasuryAfter + DistributedAfter == TotalAuthorizedAfter`

### 3.3 Table & Indexes (`cap_table_ledger_entries`)
- Table: `cap_table_ledger_entries`
- Check constraints:
  - `quantity > 0`
  - `unit_value IS NULL OR unit_value >= 0`
  - `total_authorized_before >= 0 AND in_treasury_before >= 0 AND distributed_before >= 0`
  - `in_treasury_before + distributed_before = total_authorized_before`
  - `total_authorized_after >= 0 AND in_treasury_after >= 0 AND distributed_after >= 0`
  - `in_treasury_after + distributed_after = total_authorized_after`
- Indexes:
  - `ix_cap_table_ledger_occurred_seq` on `(occurred_at DESC, sequence_number DESC)`
  - `ix_cap_table_ledger_event_type_occurred` on `(event_type, occurred_at DESC)`
  - `ix_cap_table_ledger_partner_occurred` on `(partner_id, occurred_at DESC)`
  - `ix_cap_table_ledger_reference` on `(reference_type, reference_id)`

---

## 4. REST API Contracts (`CapTableEndpoints.cs`)

All endpoints below require `AuthPolicies.PartnerOrAdmin` (`401 Unauthorized` when anonymous, `403 Forbidden` for `NewUser`).

### 4.1 `GET /api/v1/cap-table/ledger`
Query parameters:
- `eventType`: optional enum string (`Intake | WriteOff | AdhesionAllocation | Transfer | Split`)
- `partnerId`: optional `Guid`
- `from`: optional `DateOnly` (`YYYY-MM-DD`, inclusive `00:00:00Z` on `OccurredAt`)
- `to`: optional `DateOnly` (`YYYY-MM-DD`, inclusive `23:59:59.9999999Z` on `OccurredAt`)
- `search`: optional string (case-insensitive substring match against partner name, actor display name, reference type, or notes)
- `page`: `int`, default `1`, must be `>= 1`
- `pageSize`: `int`, default `20`, must be `1..100`

Validation:
- Returns `400 Bad Request` (`ValidationProblem`) if `from > to`, `page < 1`, `pageSize < 1 || pageSize > 100`, or unknown `eventType`.

Response (`200 OK`): `PagedResult<CapTableLedgerEntryDto>` ordered by `OccurredAt DESC, SequenceNumber DESC`:
```json
{
  "items": [
    {
      "id": "uuid",
      "sequenceNumber": 12,
      "eventType": "AdhesionAllocation",
      "occurredAt": "2026-12-10T14:30:00Z",
      "effectiveDate": null,
      "actorUserId": "uuid",
      "actorDisplayName": "Wladimir Lotufo Filho",
      "sourceLotId": null,
      "targetLotId": null,
      "partnerId": "uuid",
      "partnerName": "Ana Paula Mendes",
      "quantity": 5000,
      "unitValue": 10.0,
      "referenceType": "AdhesionRequest",
      "referenceId": "uuid",
      "notes": "Approved adhesion for Campaign Q4",
      "totalAuthorizedBefore": 100000,
      "inTreasuryBefore": 35000,
      "distributedBefore": 65000,
      "totalAuthorizedAfter": 100000,
      "inTreasuryAfter": 30000,
      "distributedAfter": 70000
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 12,
  "totalPages": 1
}
```

### 4.2 `GET /api/v1/cap-table/ledger/export`
Query parameters: same filter parameters as `/ledger` (`eventType`, `partnerId`, `from`, `to`, `search`), capped at **1,000 matching rows** ordered by `OccurredAt DESC, SequenceNumber DESC`.
- Validation: returns `400 Bad Request` (`ValidationProblem`) on invalid `from > to` or unknown `eventType`.
- Response (`200 OK`): `text/csv; charset=utf-8` with UTF-8 BOM, `Content-Disposition: attachment; filename="cap-table-ledger-YYYY-MM-DD.csv"`, RFC 4180 escaping, and CSV formula-injection neutralization (prefixing cells starting with `=`, `+`, `-`, `@` with `'`). Also includes response header `X-Export-Truncated: true|false` when total matches exceed `1,000`.

### 4.3 `GET /api/v1/cap-table/evolution`
Query parameters:
- `range`: `"30d" | "90d" | "12m" | "all"` (default `"90d"`)
- `from` / `to`: optional `DateOnly` custom overrides (must satisfy `from <= to`)

Aggregation Logic:
1. Resolve `[windowStart, windowEnd]` in UTC (`today` as upper bound unless custom `to` is given).
2. If entries exist strictly before `windowStart`, emit an opening carry-forward point at `windowStart` (`eventCount = 0`) using the last snapshot prior to `windowStart`.
3. Group entries within `[windowStart, windowEnd]` by UTC calendar day (`DateOnly`) and take the **last snapshot** (`max(OccurredAt, SequenceNumber)`) per active day (`eventCount = count of entries that day`).
4. If at least one point exists and the last point's date is earlier than `windowEnd`, append a flat carry-forward point at `windowEnd` (`eventCount = 0`) so the step-after series extends cleanly to today.
5. If zero ledger entries exist at all, return `points: []` (frontend renders `ui-empty-state`).

Response (`200 OK`): `CapTableEvolutionDto`:
```json
{
  "range": "90d",
  "fromDate": "2026-09-12",
  "toDate": "2026-12-11",
  "points": [
    {
      "date": "2026-09-15",
      "totalAuthorized": 100000,
      "inTreasury": 100000,
      "distributed": 0,
      "eventCount": 1
    },
    {
      "date": "2026-12-11",
      "totalAuthorized": 100000,
      "inTreasury": 35000,
      "distributed": 65000,
      "eventCount": 0
    }
  ]
}
```

---

## 5. Delta on Current Behavior

- **Added:**
  - `CapTableLedgerEntry` entity, `CapTableLedgerEventType` enum, EF Core configuration, PostgreSQL migration (`cap_table_ledger_entries`), and repository/query ports (`ICapTableLedgerRepository`).
  - `GET /api/v1/cap-table/ledger`, `GET /api/v1/cap-table/ledger/export`, and `GET /api/v1/cap-table/evolution` endpoints (`PartnerOrAdmin`).
  - Pure-SVG `ui-evolution-chart` Design System primitive (`src/app/shared/ui/ui-evolution-chart.component.ts` + `ui-evolution-chart.util.ts` + Vitest tests + `/design-system` catalog entry + `COMPONENTS.md` update) supporting step-after paths, subtle fill, interactive tooltip, series toggle legend, and clickable active-day point emission (`daySelected`).
  - `/dashboard` tabbed workspace (`Overview` with full-width Historical Equity Evolution chart below Donut + Shareholder Table, and lazy-loaded `Movement Ledger` with Event Type / Partner `ui-combobox` / Date Range / Search filters, paginated `ui-table`, full-filter CSV export, and `ui-drawer` audit detail view with copy-ID buttons).
- **Modified:**
  - `RegisterTreasuryIntakeCommand` / Handler + `TreasuryEndpoints.RegisterIntakeAsync`: resolve actor (`ActorUserId` + `Person.FullName` fallback `email`), set `EffectiveDate = AcquisitionDate`, and append `Intake` ledger entry atomically.
  - `WriteOffTreasuryLotCommand` / Handler + `TreasuryEndpoints.WriteOffAsync`: resolve actor and append `WriteOff` ledger entry atomically.
  - `ApproveAdhesionCommand` / Handler + `AdhesionEndpoints.ApproveAdhesionAsync`: resolve actor and append `AdhesionAllocation` ledger entry atomically.
  - `CapTableSeeder`: idempotent baseline backfill into `cap_table_ledger_entries` when empty.
  - `DashboardComponent` & `src/frontend/e2e/dashboard.spec.ts`: refactor into persistent 3 KPIs + `ui-tabs` (`Overview` | `Movement Ledger`) with isolated widget error/loading states and standardized English UI copy.
- **Removed:**
  - Legacy Portuguese UI copy on `/dashboard` (standardized to English for full parity with `/treasury`, `/campaigns`, and `/approvals`). Prototype scaffolding must be stripped before `QABacklog`.

---

## 6. Business Rules & Edge Cases

- **BR-01 (Append-Only Immutability):** Ledger entries are strictly append-only (`OccurredAt` monotonic UTC). No `PUT`, `PATCH`, or `DELETE` endpoints or domain mutation methods exist; backdated `AcquisitionDate` is stored as informational `EffectiveDate` without altering past snapshots.
- **BR-02 (Transactional Atomicity):** Every equity mutation (`Intake`, `WriteOff`, `AdhesionAllocation`) writes its `CapTableLedgerEntry` inside the same EF Core `SaveChangesAsync` unit of work. If validation (`400`/`422`), optimistic concurrency (`409`), or DB save fails, zero ledger entries are persisted.
- **BR-03 (Before/After Snapshot Consistency):** Every entry persists `Before` and `After` balances satisfying `InTreasury + Distributed == TotalAuthorized` (all `>= 0`).
- **BR-04 (Immutable Actor Snapshot):** `ActorDisplayName` is resolved from `Person.FullName` (fallback JWT `email`) at write time and stored immutably on the entry.
- **BR-05 (PartnerOrAdmin Corporate Transparency):** Both `Admin` and `Partner` can access `/evolution`, `/ledger`, and `/ledger/export`. `NewUser` receives `403 Forbidden`.
- **BR-06 (Deterministic Ordering & Guardrails):** Ledger sorts by `OccurredAt DESC, SequenceNumber DESC`; evolution intra-day ties resolve via `SequenceNumber DESC`. Invalid `from > to`, `page < 1`, `pageSize` outside `1..100`, or invalid `eventType`/`range` return `400 Bad Request` (`ValidationProblem`).
- **BR-07 (Safe Full-Filter CSV Export):** `GET /api/v1/cap-table/ledger/export` honors all active filters up to `1,000` rows, outputs RFC 4180 UTF-8 BOM CSV with formula-injection neutralization, and sets `X-Export-Truncated` when truncated.
- **BR-08 (Pure SVG & Isolated Resilience):** `ui-evolution-chart` uses zero third-party charting libraries, adheres to Warp/Homer tokens (`#FFBB00`, `#213946`, `#2F7D12`), and handles loading/empty/error states independently from KPIs and the Movement Ledger tab.
- **BR-09 (Idempotent Baseline Backfill):** Running `CapTableSeeder` on an existing database with zero ledger rows seeds baseline history matching current `CompanyEquity` and `CapTableEntries` without duplicating rows on subsequent restarts.

---

## 7. Acceptance Criteria (BDD / Gherkin)

### Scenario 1: Treasury intake records an immutable ledger entry with EffectiveDate & Actor snapshot
- **Given** an authenticated `Admin` submits a valid Treasury intake of `10,000` quotas with `acquisitionDate` (today or past) via `POST /api/v1/treasury/lots/intake`
- **When** the database transaction commits
- **Then** a new `CapTableLedgerEntry` is persisted with `eventType = Intake`, `occurredAt = UTC now`, `effectiveDate = acquisitionDate`, `quantity = 10000`, `targetLotId = <newLotId>`, `actorDisplayName` resolved from `Person.FullName` (fallback email), and matching `Before` -> `After` snapshots.

### Scenario 2: Treasury write-off and adhesion approval record corresponding ledger entries
- **Given** a valid Treasury write-off (`POST /api/v1/treasury/lots/{id}/write-off`) or an approved adhesion (`POST /api/v1/adhesions/{id}/approve`) executes
- **When** the transaction commits
- **Then** an immutable ledger entry (`WriteOff` with `sourceLotId` & reason, or `AdhesionAllocation` with `partnerId`, `unitValue`, & `referenceId = adhesionId`) is appended with accurate `Before` -> `After` balance snapshots.

### Scenario 3: Failed or rolled-back mutation persists zero ledger entries
- **Given** a Treasury write-off exceeds unreserved balance (`422`) OR encounters an optimistic concurrency conflict (`409`)
- **When** the command fails
- **Then** no `CapTableLedgerEntry` is persisted and previous ledger count and balances remain unchanged.

### Scenario 4: Step-after Historical Equity Evolution chart and drill-down to Movement Ledger
- **Given** an authenticated `Admin` or `Partner` opens `/dashboard` (`Overview` tab) and `GET /api/v1/cap-table/evolution?range=90d` succeeds
- **When** they inspect the step-after chart, toggle series in the legend, or change the range (`30D`, `90D`, `12M`, `All`)
- **Then** `ui-evolution-chart` updates accurately with tooltip readouts (quotas, `%`, event count)
- **And** when they click an active day point on the chart
- **Then** `/dashboard` switches to the `Movement Ledger` tab pre-filtered to that exact date (`from = date, to = date`).

### Scenario 5: Filtering, inspecting via Audit Drawer, and exporting full filtered Movement Ledger
- **Given** an authenticated `Admin` or `Partner` is on the `Movement Ledger` tab
- **When** they filter by `Event Type`, `Partner` (`ui-combobox`), date range, or search term
- **Then** `GET /api/v1/cap-table/ledger` returns matching paginated entries newest-first
- **And** clicking a row opens the audit `ui-drawer` showing `Before -> After` balances, `EffectiveDate`, full `Notes`, and copy-ID buttons
- **And** clicking **Export CSV** calls `GET /api/v1/cap-table/ledger/export` and downloads all matching filtered rows (up to `1,000`).

### Scenario 6: Access control, partial error isolation, and query validation guardrails
- **Given** a `NewUser` calls `/api/v1/cap-table/ledger`, `/ledger/export`, or `/evolution`
- **Then** the API returns `403 Forbidden`
- **And** when an authorized user sends `from > to` or an invalid `range` / `pageSize`
- **Then** the API returns `400 Bad Request` (`ValidationProblem`)
- **And** if `/evolution` fails on `/dashboard` while `/cap-table` succeeds, the KPIs, Donut, and Shareholder table still render normally with an isolated retry alert on the chart card.
