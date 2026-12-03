---
issue: 15
title: "Phase 3: Frontend Angular Setup, Layout & Partner CRUD UI"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #15 — Frontend Angular Setup, Layout & Partner CRUD UI

> **Issue:** [#15](https://gitlab.com/wladimir_l_com/partnership/-/work_items/15) · **Related:** [PLAN.md](../../PLAN.md), [app-architecture.md](../app-architecture.md), [Spec #14](./issue-14.md), [ADR-001](../adr/001-foss-stack-and-license-policy.md)

---

## 1. Goal & Scope

Build the **Angular 19 + TypeScript + Tailwind CSS** standalone SPA under `src/frontend/` integrated with `Partnership.Api` (`/api/v1/partners`), delivering a production-grade B2B Partner Management workspace with search, Tier/Status filters, pagination, Create/Edit reactive forms, inline Tier & Status management, and standardized RFC 7807 `ValidationProblemDetails` error rendering.

### Design Direction
- **Palette (Zero Purple/Violet):** Warm alabaster/stone canvas (`#F8FAFC` / `#F5F5F4`), deep slate ink (`#0F172A`), forest teal primary (`#0F766E` / `#115E59`), copper/amber highlights for `Gold`/`Silver`/`Bronze` tiers, crisp emerald/amber/rose status pills.
- **Typography:** Clean geometric sans (`Plus Jakarta Sans` / system sans fallback) with tabular numerals (`tabular-nums`) for Tax IDs, counts, and timestamps.
- **Layout:** Persistent left navigation rail (collapsible on mobile) + crisp top workspace bar + high-density B2B Partner ledger table with slide-over drawer/modal for Create & Edit forms.

### In Scope
1. **Angular 19 Standalone Workspace (`src/frontend/`):**
   - `angular.json`, `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tailwind.config.js`, `postcss.config.js`, `proxy.conf.json` (proxies `/api` → `http://localhost:8080` in local dev).
   - 100% FOSS (`MIT` / `Apache-2.0`): Angular 19, TypeScript 5.7, Tailwind CSS 3, Vitest 3 (zero-Chrome fast unit testing in Node.js CI).
2. **Core Models & Typed API Client (`src/frontend/src/app/core/`):**
   - `models/partner.models.ts`: `Partner`, `PartnerTier`, `PartnerStatus`, `PagedResponse<T>`, `CreatePartnerRequest`, `UpdatePartnerRequest`, `PartnerListParams`, `ProblemDetails` / `ValidationProblemDetails`.
   - `services/partner-api.service.ts`: typed `HttpClient` methods (`list`, `getById`, `create`, `update`, `delete`) + RFC 7807 `ProblemDetails` error parser (`parseApiError`) mapping `errors` keys (`name`, `taxId`, `email`, `tier`, `status`) directly to form controls.
3. **App Shell & Partner Management UI (`src/frontend/src/app/features/partners/`):**
   - **App Shell (`AppComponent`):** Responsive sidebar navigation (`Partners`, `API Docs`, environment badge) + router outlet.
   - **Partner Dashboard (`PartnerListComponent`):**
     - Summary KPI strip (Total Partners, Active, Pending, Gold Tier).
     - Live search bar + `Tier` (`All | Bronze | Silver | Gold`) and `Status` (`All | Pending | Active | Suspended`) filter controls.
     - Accessible, responsive table with inline Tier/Status badges, quick Edit/Delete actions, and Pagination controls (`Previous` / `Next` + page indicator).
     - Clean empty, loading, and error states.
   - **Partner Create/Edit Drawer (`PartnerFormComponent`):**
     - Angular Reactive Forms with client-side validators mirroring `Partnership.Domain` rules (`name`, `taxId`, `email`, `tier`, `status`).
     - Displays backend RFC 7807 `ValidationProblemDetails` field-level errors and `409 Conflict` / `422 Unprocessable Entity` banners cleanly.
4. **Unit Tests & GitLab CI (`.gitlab-ci.yml`):**
   - Vitest unit tests covering `parseApiError` (RFC 7807 `400`/`409`/`422`), `PartnerApiService` query serialization, and Partner form validation logic.
   - Add `frontend:build` and `frontend:test` jobs in `.gitlab-ci.yml` (`node:22-alpine`, cached `npm ci`).

### Out of Scope (Tracked in `#16`)
- Login/Register screens, `authGuard`, and HTTP `Bearer` token interceptor — tracked in `#16`.
- `Playwright` E2E test suite & CI job — tracked in `#16`.

---

## 2. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | Angular SPA builds cleanly in production mode | `npm run build` exits `0` in `src/frontend/` |
| 2 | Unit tests pass cleanly in Node.js (headless) | `npm test` (Vitest) exits `0` in `src/frontend/` |
| 3 | Backend `ValidationProblemDetails` errors map cleanly to fields | `api-error.util.spec.ts` passes |
| 4 | GitLab CI runs `frontend:build` and `frontend:test` green | MR pipeline passes all backend + frontend jobs |

---

## 3. Handoff Readiness

- **Needs Prototype?** `false` (Direct Angular SPA implementation; design direction locked).
- **Next Stage on Approval:** Commit & merge `refin/15-angular-partner-crud-ui` → `main`, then implement on `feature/15-angular-partner-crud-ui`.
