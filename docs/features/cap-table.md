# Feature: Cap Table & Executive Dashboard

- **Domain:** `cap-table`
- **Capability:** `overview`
- **Status:** `Active`
- **Last Synced Story:** `#36` *(consolidating `#28`)*

---

## 1. Purpose & Scope
Provides the main landing dashboard (`/dashboard`) displaying the company's current **Cap Table** equity composition: authorized vs. treasury vs. distributed quotas, visual equity distribution chart, and searchable/sortable shareholder breakdown backed by live API data.
- **In Scope:** `GET /api/v1/cap-table` equity summary calculation, 3 executive KPI cards (`Total Authorized`, `In Treasury`, `Distributed`), SVG donut chart (`ui-donut-chart`), and interactive shareholder table (`ui-table`) with live search and sorting.
- **Out of Scope / Boundaries:** Quota acquisition simulation and adhesion requests (owned by [`campaigns/adhesion-simulator.md`](./campaigns/adhesion-simulator.md)), approval queue cap-table mutations (planned in `#31`), and historical cap-table snapshots.

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **`Admin` & `Partner` (`PartnerOrAdmin` / `workspaceGuard`)** | View `/dashboard` and fetch `GET /api/v1/cap-table` | Read-only equity view; `NewUser` is redirected to `/pending-activation` |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Viewing live Cap Table summary and ownership distribution
- **Given** an authenticated `Admin` or `Partner` navigates to `/dashboard`
- **When** the page loads `GET /api/v1/cap-table`
- **Then** the dashboard renders the `Total Authorized`, `In Treasury` (with `%` available), and `Distributed` (with `%` allocated) KPIs, the SVG donut chart, and the shareholder table with each partner's quotas, ownership `%`, and status.

### Behavior 2: Searching and sorting shareholders
- **Given** the Cap Table contains multiple shareholder entries
- **When** the user types a partner name in the search input or sorts by quotas / ownership `%`
- **Then** the table filters and orders the displayed entries in real time without additional backend requests.

### Behavior 3: Empty distribution state (100% in treasury)
- **Given** `CompanyEquity` has authorized quotas but zero distributed `CapTableEntry` rows
- **When** `/dashboard` loads
- **Then** `inTreasury` equals `totalAuthorized`, `distributed` is `0`, and the table displays a clear empty state.

## 4. Business Rules & Invariants
- **BR-01 (Treasury Balance):** `inTreasury = totalAuthorized - distributed` (never negative).
- **BR-02 (Ownership Percentage):** `percentage = round((quotas / totalAuthorized) * 100, 2)` when `totalAuthorized > 0`.
- **BR-03 (No Prototype Scaffolding):** Dashboard relies exclusively on `GET /api/v1/cap-table` (prototype `MockStateService` and hardcoded mock fallbacks were stripped prior to QA).

## 5. Interfaces, Data & UI References
- **API Endpoint (`src/Partnership.Api/Endpoints/CapTableEndpoints.cs`):**
  - `GET /api/v1/cap-table` *(`PartnerOrAdmin`)* -> `200 OK` (`CapTableSummaryDto`: `totalAuthorized`, `inTreasury`, `distributed`, `entries[]`)
- **Core Entities (`src/Partnership.Domain/CapTable/`):** `CompanyEquity`, `CapTableEntry`.
- **UI Route:** `/dashboard` (`DashboardComponent`), using `ui-card`, `ui-stat-card`, `ui-donut-chart`, `ui-input`, `ui-table`, and `ui-badge` (`DESIGN.md` / `src/frontend/COMPONENTS.md`).

## 6. Related Stories (Change History)
| Story | Date / Release | Summary of Delta Applied |
| :--- | :--- | :--- |
| `#28` | `2026-12-07` | Implemented Cap Table domain (`CompanyEquity`, `CapTableEntry`), `GET /api/v1/cap-table`, and `/dashboard` view; stripped prototype mocks before QA. |
| `#36` | `2026-12-09` | Consolidated baseline Living Feature Spec ahead of `v0.1.0`. |
