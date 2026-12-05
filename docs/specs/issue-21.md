---
issue: 21
title: "Design System Expansion: @angular/cdk Foundation, Tooltip Property, Wave 1 & Wave 2 Primitives"
needs-prototype: false
status: Refin
---

# Spec #21 — Design System Expansion (Wave 0 → Wave 2)

> **Issue:** [#21](https://gitlab.com/wladimir_l_com/partnership/-/work_items/21) · **Built on:** [Spec #20 foundation](https://gitlab.com/wladimir_l_com/partnership/-/work_items/20) · **Related:** [DESIGN.md](../../DESIGN.md), [COMPONENTS.md](../../src/frontend/COMPONENTS.md), [prototype-rules.md](../../src/frontend/prototype-rules.md), [PLAN.md](../../PLAN.md)

---

## 1. Goal & Scope

Extend the **Partnership Ledger** Design System from 9 to 24 primitives so the Angular SPA covers the UI patterns actually used in the legacy `PartnerShipOld` (ASP.NET MVC + Homer/Bootstrap 3 + ~45 jQuery plugins), without importing any themed UI kit.

### Evidence (legacy usage across 131 `.cshtml` views)

| Legacy pattern | Views | New primitive | Wave |
| :--- | :-: | :--- | :-: |
| `hpanel` panels | 76 | `ui-card` (Stable) | — |
| DataTables (44 with Excel/PDF export) | 53 | `ui-table` | 1 |
| Select2 | 37 | `ui-combobox` | 1 |
| SweetAlert / Bootstrap Modal | 34 / 12 | `ui-dialog` + `UiConfirmService` | 1 |
| iCheck / Switchery | 33 / 7 | `ui-checkbox` / `ui-switch` | 1 |
| Bootstrap Tooltip / Popover | 23 | `[tooltip]` property | 0 |
| Breadcrumb | 21 | `ui-breadcrumb` | 1 |
| Ladda spinners | 21 | `ui-button` `loading` (Stable) | — |
| bootstrap-datepicker | 20 | `ui-datepicker` | 1 |
| Dual-list partials (`Disponivel` ↔ `Atribuida`) | 12 | `ui-transfer-list` | 2 |
| TouchSpin / jQuery Mask / MoneyMask | 9 / 7 | `ui-input` `type="number"` + `mask` | 2 |
| Textarea / Dropzone & FileUpload | 8 / 8 | `ui-textarea` / `ui-file-upload` | 2 |
| Toastr | 7 | `UiToastService` | 1 |
| Progress bar / Dropdown menu / Radio / Tabs | 6 / 5 / 4 / 2 | `ui-progress` / `ui-dropdown` / `ui-radio-group` / `ui-tabs` | 2 |

### Key Decisions

1. **Headless foundation:** `@angular/cdk` `^19.2.0` (`MIT`, same release train as Angular 19.2) for `overlay`, `a11y`, `dialog`, `table`, `listbox`, `menu`, `text-field`, `drag-drop`. Only `@angular/cdk/overlay-prebuilt.css` is imported (structural, no theme).
2. **Tooltip is a property, not a component:** `UiTooltipDirective` attached to every interactive `ui-*` primitive via `hostDirectives` (inputs `tooltip`, `tooltipPosition`).
3. **Zero extra runtime dependencies** beyond `@angular/cdk`: no date library (native `Date` + `Intl`), no mask library (pure TS formatters), no CSV library.
4. **Server-side first:** `ui-table` sort/pagination emit events consumed by existing API query params (`/api/v1/partners`).
5. **Export (confirmed):** client-side CSV export of the current dataset is sufficient for this issue; XLSX/PDF server-side export is deferred to a future backend issue.

### Out of Scope (legacy dead weight — 0 views or not justified)

Summernote, ionRangeSlider, DHTMLX Gantt, FullCalendar, ECharts/Chart.js/Flot/Morris charts, Bootstrap Tour, CodeMirror, x-editable inline edit, image Cropper, DataTables RowGroup/FixedColumns.

---

## 2. Delivery Plan (one MR per increment)

```mermaid
flowchart LR
    W0["Wave 0<br/>CDK + tooltip property"] --> W1a["1a Feedback<br/>dialog, confirm, toast"]
    W0 --> W1b["1b Form controls<br/>checkbox, switch, combobox, datepicker"]
    W1a --> W1c["1c Data & nav<br/>table, breadcrumb + adoption"]
    W1b --> W1c
    W1c --> W2a["2a Forms<br/>textarea, radio, number, masks, file-upload"]
    W1c --> W2b["2b Structure<br/>tabs, dropdown, progress, transfer-list"]
```

### Wave 0 — Foundation

- Add `@angular/cdk` to `src/frontend/package.json`; import `@angular/cdk/overlay-prebuilt.css` in global styles; verify license gate in CI (`check_compliance`).
- Create `ui-tooltip.directive.ts` (Overlay + `AriaDescriber`, 300 ms hover delay, focus-immediate, `Escape`, auto-flip, works on disabled hosts).
- Register as `hostDirectives` on `ui-button`, `ui-input`, `ui-select`, `ui-badge`, `ui-stat-card`; inner focusable elements receive `aria-describedby`.
- Showcase section "Tooltip" in `/design-system`; Vitest specs for directive open/close/aria behavior.

### Wave 1a — Feedback & Overlays

- `ui-dialog` (CDK `Dialog`), `UiConfirmService.confirm()` (Promise-based, `danger` tone, optional `requireText`).
- `UiToastService` + `ui-toast-outlet` (placed once in `AppComponent`).
- **Adoption:** `PartnerListComponent.deletePartner()` must confirm via `UiConfirmService` (currently deletes without confirmation) and report success/failure via toast.

### Wave 1b — Form Controls

- `ui-checkbox`, `ui-switch` (native semantics restyled, `ControlValueAccessor`).
- `ui-combobox` (single/multi, debounced `searchChange`, chips with `+N` overflow).
- `ui-datepicker` (single/range, presets, ISO values, `pt-BR` display, keyboard calendar grid).
- **Adoption:** Partner list Tier/Status filters may switch to `ui-combobox` multi-select once API supports multiple values (otherwise keep `ui-select`).

### Wave 1c — Data & Navigation

- `ui-table` + `ui-column` + `uiCell` template (cdk-table, sort, pagination, selection via `ui-checkbox`, loading/empty/error, CSV export, sticky header).
- `ui-breadcrumb`.
- **Adoption:** Replace the raw `<table>` and manual pager in `partner-list.component.ts` with `ui-table`; add breadcrumb to Partner form route.

### Wave 2a — Secondary Form Controls

- `ui-textarea` (CDK autosize, counter), `ui-radio-group` (default + card), `ui-input` `type="number"` (`min`/`max`/`step`).
- `ui-input` `mask` (`cpf`, `cnpj`, `taxId`, `phone`, `cep`, `currency`) with formatters in `src/app/shared/utils/masks.ts` + unit tests per mask.
- `ui-file-upload` (dropzone, validation, per-file `ui-progress` slot — transport stays in feature services).
- **Adoption:** Apply `mask="taxId"` to the Partner form `TaxId` field.

### Wave 2b — Structure & Assignment

- `ui-tabs` / `ui-tab`, `ui-dropdown` (CDK Menu), `ui-progress`.
- `ui-transfer-list` (CDK Listbox, search, move selected/all, counters).
- **Adoption:** Row actions in `ui-table` (Edit / Delete) move into an `ui-dropdown` kebab menu on mobile breakpoints.

### Per-Increment Definition of Done

1. API matches the contract in [COMPONENTS.md](../../src/frontend/COMPONENTS.md); deviations update the contract in the same MR.
2. Visuals use only semantic tokens from [DESIGN.md](../../DESIGN.md) / `tailwind.config.js` (no arbitrary hex).
3. Each primitive demonstrated in `/design-system` across `filled` / `empty` / `loading` / `error` states (`MockStateService`) where applicable.
4. Keyboard-only walkthrough passes (Tab, Shift+Tab, arrows, Enter/Space, Escape) with visible `focus-visible` rings; WCAG 2.1 AA contrast.
5. Status flipped from **Wave N** to **Stable** in `COMPONENTS.md`; `prototype-rules.md` selector list updated.

---

## 3. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | `@angular/cdk` is the only new runtime dependency and passes the FOSS license gate | `npm ls --prod` + `check_compliance` CI job |
| 2 | `npm run typecheck`, `npm test` (Vitest), and `npm run build` pass after each increment | Local + `frontend:build-test` CI job |
| 3 | Production bundle growth stays within Angular budgets (target: ≤ 60 kB gzip for all of Wave 0–2) | `ng build` budget report |
| 4 | Every primitive renders in `/design-system` with keyboard and screen-reader semantics verified | Manual a11y walkthrough + Playwright smoke on `/design-system` |
| 5 | Partner delete requires confirmation and shows toast feedback; Partner list uses `ui-table` | Playwright E2E (`e2e/partners.spec.ts` updated) |
| 6 | No raw `<table>`, `window.confirm`, `window.alert`, or `title=` tooltips remain in `src/app/features/` | `grep` check in review |

---

## 4. Handoff Readiness

- **Needs Prototype?** `false` — visual language is fully specified in [DESIGN.md](../../DESIGN.md); each primitive is prototyped directly in `/design-system`.
- **Resolved:** Export scope — client-side CSV only (see Key Decision 5).
- **Open Question:** Should the Partner list Tier/Status filters allow selecting **multiple values at once** (e.g. `Gold + Silver`) via `ui-combobox` multi-select? This requires the API to accept repeated query params (`?tier=Gold&tier=Silver`). Until decided, filters stay single-value (`ui-select`).
- **Next Stage on Approval:** Move #21 to `DevBacklog`, then implement Wave 0 on `feature/21-design-system-expansion`.
