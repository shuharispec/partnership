# Feature: Cap Table, Movement Ledger & Executive Dashboard

- **Domain:** `cap-table`
- **Capability:** `overview`
- **Status:** `Active`
- **Last Synced Story:** `#44`

---

## 1. Purpose & Scope
Provides the main landing dashboard (`/dashboard`) displaying the company's current **Cap Table** equity composition, **Historical Equity Evolution** step-after timeline, and an immutable append-only **Movement Ledger** (`cap_table_ledger_entries`) backed by live API data.
- **In Scope:**
  - `GET /api/v1/cap-table` equity summary calculation, 3 persistent executive KPI cards (`Total Authorized`, `In Treasury`, `Distributed`), SVG donut chart (`ui-donut-chart`), and interactive shareholder table (`ui-table`) with live search and sorting.
  - Append-only `CapTableLedgerEntry` (`cap_table_ledger_entries`) recording `Intake`, `WriteOff`, `AdhesionAllocation`, `Transfer`, and `Split` with monotonic UTC `OccurredAt`, optional `EffectiveDate`, immutable `ActorDisplayName` snapshot, and `Before`/`After` balance snapshots.
  - `GET /api/v1/cap-table/evolution` daily end-of-day carry-forward aggregation across `30d | 90d | 12m | all`, rendered via pure-SVG `ui-evolution-chart` (step-after curve, interactive tooltip, clickable legend toggles, and day-click drill-down).
  - `GET /api/v1/cap-table/ledger` (filtered & paginated) and `GET /api/v1/cap-table/ledger/export` (RFC 4180 UTF-8 BOM CSV up to `1,000` rows with formula-injection neutralization and `X-Export-Truncated` header), displayed in the lazy-loaded `Movement Ledger` tab with an audit detail `ui-drawer`.
- **Out of Scope / Boundaries:** Quota lot intake/write-off/transfer/split management (owned by [`treasury.md`](./treasury.md)), adhesion simulation and approval queue (owned by [`campaigns/adhesion-simulator.md`](./campaigns/adhesion-simulator.md) and [`campaigns/approval-queue.md`](./campaigns/approval-queue.md)), Vesting/Lock-up schedules (`#40`), Partner self-service portal (`#41`), and PDF/Excel accounting export (Wave 5).

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **`Admin` & `Partner` (`PartnerOrAdmin` / `workspaceGuard`)** | View `/dashboard`, fetch `/api/v1/cap-table`, `/evolution`, `/ledger`, inspect audit detail drawer, and export filtered CSV via `/ledger/export` | Corporate Share Register (`LivroRegistro`) transparency; read-only on `/dashboard`. `NewUser` receives `403 Forbidden` on API and is redirected to `/pending-activation`. |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Viewing live Cap Table summary and ownership distribution
- **Given** an authenticated `Admin` or `Partner` navigates to `/dashboard`
- **When** the page loads `GET /api/v1/cap-table`
- **Then** the dashboard renders the persistent `Total Authorized`, `In Treasury`, and `Distributed` KPIs, the SVG donut chart, and the searchable/sortable shareholder table in English.

### Behavior 2: Viewing step-after Historical Equity Evolution and drilling down to Movement Ledger
- **Given** an authenticated `Admin` or `Partner` is on the `Overview` tab of `/dashboard`
- **When** `GET /api/v1/cap-table/evolution?range=90d` returns daily balance snapshots
- **Then** `ui-evolution-chart` renders `Total Authorized`, `In Treasury`, and `Distributed` step-after curves with hover/focus readouts, clickable series legend toggles, and range switching (`30D`, `90D`, `12M`, `All`)
- **And** clicking an active event day switches to the `Movement Ledger` tab pre-filtered to that exact UTC date.

### Behavior 3: Filtering, inspecting via Audit Drawer, and exporting the Movement Ledger
- **Given** an authenticated `Admin` or `Partner` opens the lazy-loaded `Movement Ledger` tab
- **When** they filter by `Event Type`, `Partner` (`ui-combobox`), UTC date range, or search term
- **Then** `GET /api/v1/cap-table/ledger` returns paginated entries newest-first, clicking a row or `Details` opens the audit `ui-drawer` (`Before -> After` balances, `EffectiveDate`, full `Notes`, copy-ID buttons), and `Export CSV` downloads up to `1,000` matching filtered rows via `GET /api/v1/cap-table/ledger/export`.

### Behavior 4: Atomic ledger recording, empty state, and error isolation
- **Given** a Treasury intake, Treasury write-off, Lot transfer/split, or Adhesion approval commits
- **Then** a corresponding immutable `CapTableLedgerEntry` is persisted atomically in the same database transaction (zero entries persisted on rollback/`422`/`409`)
- **And** on `/dashboard`, summary, evolution chart, and movement ledger maintain isolated loading, empty, and retryable error states; invalid query ranges (`from > to`, invalid `range`/`pageSize`/`eventType`) return `400 Bad Request` (`ValidationProblem`).

## 4. Business Rules & Invariants
- **BR-01 (Treasury Balance & Dynamic Equity):** `CompanyEquity.TotalAuthorized` (`>= 0`) is synchronized transactionally with Treasury `QuotaLot` intake and write-off operations ([`treasury.md`](./treasury.md)); `inTreasury = totalAuthorized - distributed` (never negative).
- **BR-02 (Ownership Percentage):** `percentage = round((quotas / totalAuthorized) * 100, 2)` when `totalAuthorized > 0`.
- **BR-03 (Append-Only Ledger & Snapshot Invariant):** `CapTableLedgerEntry` has no update/delete mutations; `OccurredAt` is monotonic UTC (`EffectiveDate` stores optional backdated business dates such as `Intake.AcquisitionDate`), `Quantity > 0`, and both `Before` and `After` snapshots enforce `InTreasury + Distributed == TotalAuthorized`.
- **BR-04 (Immutable Actor Snapshot):** `ActorDisplayName` is resolved from `Person.Name` (fallback `ApplicationUser.FullName` / JWT `email` / `"System Seed"`) at write time and persisted immutably.
- **BR-05 (Safe Full-Filter CSV Export):** `GET /api/v1/cap-table/ledger/export` caps at `1,000` rows, outputs RFC 4180 UTF-8 BOM CSV with formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), and sets `X-Export-Truncated`.
- **BR-06 (Idempotent Baseline & Lot Reconciliation Backfill):** `CapTableSeeder` backfills baseline ledger entries when `cap_table_ledger_entries` is empty and idempotently reconciles any `CapTableEntry.Quotas > Σ Partner lot totals` gap into `Partner` lots (`Origin = Adjustment`) from Treasury lots FIFO.
- **BR-07 (No Prototype Scaffolding):** `/dashboard` relies exclusively on live `/api/v1/cap-table*` endpoints (`MockStateService` and `dashboard.mock.ts` stripped prior to `QABacklog`).

## 5. Interfaces, Data & UI References
- **API Endpoints (`src/Partnership.Api/Endpoints/CapTableEndpoints.cs`, `PartnerOrAdmin`):**
  - `GET /api/v1/cap-table` -> `200 OK` (`CapTableSummaryDto`)
  - `GET /api/v1/cap-table/evolution?range=30d|90d|12m|all&from=&to=` -> `200 OK` (`CapTableEvolutionDto`) | `400`
  - `GET /api/v1/cap-table/ledger?eventType=&partnerId=&from=&to=&search=&page=&pageSize=` -> `200 OK` (`PagedResult<CapTableLedgerEntryDto>`) | `400`
  - `GET /api/v1/cap-table/ledger/export?eventType=&partnerId=&from=&to=&search=` -> `200 OK` (`text/csv`, `X-Export-Truncated`) | `400`
- **Core Entities (`src/Partnership.Domain/CapTable/`):** `CompanyEquity`, `CapTableEntry`, `CapTableLedgerEntry` (`cap_table_ledger_entries`).
- **UI Route & Components:** `/dashboard` (`DashboardComponent`, `LedgerDetailDrawerComponent`), using `ui-tabs`, `ui-stat-card`, `ui-card`, `ui-donut-chart`, `ui-evolution-chart` (pure SVG), `ui-select`, `ui-combobox`, `ui-datepicker`, `ui-input`, `ui-table`, `ui-drawer`, `ui-badge`, `ui-button`, `ui-alert`, and `UiToastService` (`DESIGN.md` / `src/frontend/COMPONENTS.md`).
