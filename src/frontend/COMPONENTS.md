# UI Component Dictionary (`COMPONENTS.md`)

> Single source of truth for the **Partnership Ledger** UI primitives (`src/app/shared/ui/`).
> **Rules:**
> 1. Follow the **Anti-Raw-HTML** principle from `prototype-rules.md` — always reuse these primitives instead of duplicating raw HTML styles.
> 2. All visual tokens come from [DESIGN.md](../../DESIGN.md) via `tailwind.config.js`.
> 3. Every **Stable** component below is live-previewed at `/design-system`. **Planned** components are API contracts — they must not be consumed by feature screens until promoted to Stable.
> 4. Interactive overlays and accessibility primitives are built on **`@angular/cdk`** (`MIT`, headless — no Material theme). See the roadmap in [Spec #21](../../docs/specs/issue-21.md).

---

## Status Legend

| Status | Meaning |
| :--- | :--- |
| **Stable** | Implemented, tested, documented in `/design-system`; safe to use in feature screens. |
| **Wave 0** | Cross-cutting foundation (`@angular/cdk` + shared `tooltip` property). |
| **Wave 1** | Planned — high-frequency primitives (replaces ~80% of legacy `PartnerShipOld` UI patterns). |
| **Wave 2** | Planned — secondary and domain-specific primitives. |

---

## Summary Table

| Primitive | Selector | File | Status | Primary Use | Legacy Equivalent (`PartnerShipOld`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Tooltip (property) | `[tooltip]` | `src/app/shared/ui/ui-tooltip.directive.ts` | Stable | Contextual hint exposed as an input on every `ui-*` primitive | Bootstrap Tooltip / Popover |
| Button | `ui-button` | `src/app/shared/ui/ui-button.component.ts` | Stable | Primary, secondary, ghost, danger, and dark-chrome actions | `.btn` + Ladda |
| Input | `ui-input` | `src/app/shared/ui/ui-input.component.ts` | Stable | Accessible text/email/password/search/number/masked control (`ControlValueAccessor`) | `<input>` + jQuery Mask / MoneyMask / TouchSpin |
| Select | `ui-select` | `src/app/shared/ui/ui-select.component.ts` | Stable | Accessible native dropdown selector (`ControlValueAccessor`) | `<select>` |
| Badge | `ui-badge` | `src/app/shared/ui/ui-badge.component.ts` | Stable | Partner Status, Tier, and Role semantic pills | `.label-*` / `.badge` |
| Card | `ui-card` | `src/app/shared/ui/ui-card.component.ts` | Stable | Elevated white surface container with warm border | `hpanel` |
| Stat Card | `ui-stat-card` | `src/app/shared/ui/ui-stat-card.component.ts` | Stable | KPI counter tile with `tabular-nums` and skeleton loading state | — |
| Donut Chart | `ui-donut-chart` | `src/app/shared/ui/ui-donut-chart.component.ts` | Stable | Pure SVG distribution donut chart with legend, loading, and empty states | — |
| Evolution Chart | `ui-evolution-chart` | `src/app/shared/ui/ui-evolution-chart.component.ts` | Stable | Pure SVG step-after historical equity timeline with interactive tooltip, clickable legend toggles, and active-day drill-down | `PainelDeLotes` historical chart |
| Alert | `ui-alert` | `src/app/shared/ui/ui-alert.component.ts` | Stable | `role="alert"` status banner with optional error code & retry action | `.alert-*` |
| Empty State | `ui-empty-state` | `src/app/shared/ui/ui-empty-state.component.ts` | Stable | Structured zero-data / empty search placeholder with optional CTA | — |
| Drawer | `ui-drawer` | `src/app/shared/ui/ui-drawer.component.ts` | Stable | Accessible slide-over dialog with Escape-key dismissal | Bootstrap Modal (forms) |
| Table | `ui-table` | `src/app/shared/ui/table/ui-table.component.ts` | Stable | Sortable, paginated data grid with loading/empty/error states, row selection, and CSV export | DataTables + Buttons |
| Dialog / Confirm | `ui-dialog`, `UiConfirmService` | `src/app/shared/ui/dialog/` | Stable | Modal dialogs and destructive-action confirmations | SweetAlert + Bootstrap Modal |
| Toast | `UiToastService` + `ui-toast-outlet` | `src/app/shared/ui/toast/` | Stable | Non-blocking success/info/warning/error notifications | Toastr |
| Checkbox | `ui-checkbox` | `src/app/shared/ui/ui-checkbox.component.ts` | Stable | Boolean / indeterminate selection (`ControlValueAccessor`) | iCheck |
| Switch | `ui-switch` | `src/app/shared/ui/ui-switch.component.ts` | Stable | Immediate on/off setting toggle (`ControlValueAccessor`) | Switchery |
| Combobox | `ui-combobox` | `src/app/shared/ui/combobox/ui-combobox.component.ts` | Stable | Searchable single/multi-select with async options (`ControlValueAccessor`) | Select2 |
| Datepicker | `ui-datepicker` | `src/app/shared/ui/datepicker/ui-datepicker.component.ts` | Stable | Single date or date-range picker with ISO values (`ControlValueAccessor`) | bootstrap-datepicker |
| Breadcrumb | `ui-breadcrumb` | `src/app/shared/ui/ui-breadcrumb.component.ts` | Stable | Hierarchical page location with `RouterLink` | `.breadcrumb` |
| Textarea | `ui-textarea` | `src/app/shared/ui/ui-textarea.component.ts` | Stable | Multi-line text with auto-resize and character counter (`ControlValueAccessor`) | `<textarea>` |
| Radio Group | `ui-radio-group` | `src/app/shared/ui/ui-radio-group.component.ts` | Stable | Mutually exclusive options with roving focus (`ControlValueAccessor`) | `type="radio"` |
| Tabs | `ui-tabs`, `ui-tab` | `src/app/shared/ui/tabs/` | Stable | In-page section switching with keyboard navigation | `nav-tabs` |
| Dropdown Menu | `ui-dropdown` | `src/app/shared/ui/ui-dropdown.component.ts` | Stable | Row/page action menu (kebab or button trigger) | `dropdown-menu` |
| Progress | `ui-progress` | `src/app/shared/ui/ui-progress.component.ts` | Stable | Determinate / indeterminate progress bar | `progress-bar` |
| File Upload | `ui-file-upload` | `src/app/shared/ui/ui-file-upload.component.ts` | Stable | Drag-and-drop file selection with type/size validation and per-file progress | Dropzone / jQuery-File-Upload |
| Transfer List | `ui-transfer-list` | `src/app/shared/ui/ui-transfer-list.component.ts` | Stable | Dual-list "Available ↔ Assigned" selection (`ControlValueAccessor`) | `*Disponivel` / `*Atribuida` partials |

---

## Shared Conventions (all primitives)

- **Tooltip property:** every `ui-*` primitive accepts `tooltip` and `tooltipPosition` through `hostDirectives` (see below). Never wrap a primitive in a separate tooltip element.
- **Forms:** every value-bearing primitive implements `ControlValueAccessor` (works with `formControlName` and `ngModel`) and accepts `id`, `label`, `hint`, `ariaLabel`, `disabled`, and `errors` (`readonly string[]`) — rendering `aria-invalid` and `aria-describedby` exactly like `ui-input`.
- **States:** data-bearing primitives (`ui-table`, `ui-combobox`, `ui-transfer-list`, `ui-file-upload`) expose a `loading` input and render `empty` / `error` states consistent with `MockStateService`.
- **Inputs/Outputs:** Signals API only (`input()`, `model()`, `output()`); no decorators.

---

## Component API Reference — Stable

### `ui-button` (`UiButtonComponent`)
- **Inputs:**
  - `variant`: `'primary' | 'secondary' | 'ghost' | 'danger' | 'chrome'` (default: `'primary'`)
  - `size`: `'sm' | 'md' | 'lg'` (default: `'md'`)
  - `type`: `'button' | 'submit' | 'reset'` (default: `'button'`)
  - `disabled`: `boolean` (default: `false`)
  - `loading`: `boolean` (default: `false`)
  - `fullWidth`: `boolean` (default: `false`)
  - `ariaLabel`: `string | undefined`
  - `tooltip`, `tooltipPosition` *(Wave 0)*
- **Outputs:** `clicked: MouseEvent`

### `ui-input` (`UiInputComponent`)
- **Forms:** Implements `ControlValueAccessor` (compatible with `formControlName` and `ngModel`).
- **Inputs:** `id`, `label`, `type` (`'text' | 'email' | 'password' | 'search'`), `placeholder`, `autocomplete`, `hint`, `ariaLabel`, `monospace` (`boolean`), `errors` (`readonly string[]`), `tooltip`, `tooltipPosition` *(Wave 0)*.
- **Wave 2 additions:**
  - `type` adds `'number'`, with `min`, `max`, `step` (replaces TouchSpin).
  - `mask`: `'cpf' | 'cnpj' | 'taxId' | 'phone' | 'cep' | 'currency' | null` (default: `null`). Displays the formatted value while emitting the **raw normalized value** to the form control (digits only; `currency` emits a `number`). Formatters are pure TypeScript functions in `src/app/shared/utils/masks.ts` (zero dependencies).

### `ui-select` (`UiSelectComponent`)
- **Forms:** Implements `ControlValueAccessor` (compatible with `formControlName` and `ngModel`).
- **Inputs:** `id`, `label`, `options` (`readonly (string | { label: string; value: string })[]`), `emptyOptionLabel`, `ariaLabel`, `errors` (`readonly string[]`), `tooltip`, `tooltipPosition` *(Wave 0)*.
- **Guidance:** Use for short static lists (≤ 10 options). Use `ui-combobox` for search, async, or multi-select.

### `ui-badge` (`UiBadgeComponent`)
- **Inputs:** `tone`: `'active' | 'pending' | 'danger' | 'gold' | 'silver' | 'bronze' | 'brand' | 'neutral'` (default: `'neutral'`), `tooltip`, `tooltipPosition` *(Wave 0)*.

### `ui-card` (`UiCardComponent`)
- **Inputs:** `padding`: `'none' | 'sm' | 'md' | 'lg'` (default: `'md'`).

### `ui-stat-card` (`UiStatCardComponent`)
- **Inputs:** `label` *(required)*, `value` *(required)*, `tone`: `'default' | 'active' | 'pending' | 'brand' | 'danger'`, `loading` (`boolean`), `tooltip`, `tooltipPosition` *(Wave 0 — e.g., metric definition)*.

### `ui-alert` (`UiAlertComponent`)
- **Inputs:** `tone`: `'error' | 'warning' | 'success' | 'info'` (default: `'error'`), `title`, `message` *(required)*, `code`, `actionLabel`.
- **Outputs:** `actionClicked: void`

### `ui-empty-state` (`UiEmptyStateComponent`)
- **Inputs:** `title` *(required)*, `description`, `actionLabel`.
- **Outputs:** `actionClicked: void`

### `ui-drawer` (`UiDrawerComponent`)
- **Inputs:** `title` *(required)*, `subtitle`, `ariaLabel`.
- **Outputs:** `closed: void` (emits on Close button click or `Escape` key).
- **Guidance:** Use for long forms and record details. Use `ui-dialog` / `UiConfirmService` for short decisions.

---

## Component API Reference — Wave 0 (Foundation — Stable)

### `[tooltip]` property (`UiTooltipDirective`)
- **Base:** `@angular/cdk/overlay` (`FlexibleConnectedPositionStrategy` with automatic flip) + `@angular/cdk/a11y` (`AriaDescriber`).
- **Exposure:** Attached to every interactive `ui-*` primitive via `hostDirectives: [{ directive: UiTooltipDirective, inputs: ['tooltip', 'tooltipPosition'] }]`. Also usable standalone (`<span uiTooltip tooltip="...">`) on icons or table cells.
- **Inputs:**
  - `tooltip`: `string | null` (default: `null` — renders nothing)
  - `tooltipPosition`: `'top' | 'bottom' | 'left' | 'right'` (default: `'top'`, auto-flips on viewport collision)
  - `tooltipDisabled`: `boolean` (default: `false`)
- **Behavior:** Opens on pointer hover (300 ms delay) and keyboard focus (immediate); closes on pointer leave, blur, `Escape`, or scroll. Text-only (no HTML). The host primitive forwards the generated description id to its inner focusable element (`aria-describedby`). Must also work on **disabled** primitives (explains why an action is unavailable).
- **Usage:**
  ```html
  <ui-button variant="danger" [disabled]="!isAdmin()" tooltip="Only Admins can delete partners">Delete</ui-button>
  <ui-badge tone="gold" tooltip="Annual revenue above R$ 1M" tooltipPosition="right">Gold</ui-badge>
  ```

---

## Component API Reference — Wave 1 (Planned)

### `ui-table` (`UiTableComponent<T>`)
- **Base:** `@angular/cdk/table` (`CdkTable`) — column definitions via `ui-column` content children.
- **Inputs:** `data` (`readonly T[]`), `trackBy` (`keyof T`, required), `loading`, `error` (`string | null`), `emptyTitle`, `emptyDescription`, `selectable` (`'none' | 'single' | 'multi'`), `sort` (`{ active: string; direction: 'asc' | 'desc' } | null`), `page`, `pageSize`, `totalCount`, `pageSizeOptions` (default: `[10, 25, 50]`), `exportFileName` (enables CSV export when set), `stickyHeader` (`boolean`).
- **`ui-column` inputs:** `key` *(required)*, `header` *(required)*, `sortable`, `align` (`'start' | 'end' | 'center'`), `numeric` (applies `tabular-nums` + end alignment), `width`, `headerTooltip`; optional `<ng-template uiCell let-row>` for custom cells (badges, action menus).
- **Outputs:** `sortChange`, `pageChange` (`{ page, pageSize }`), `selectionChange` (`readonly T[]`), `rowClick` (`T`), `exportRequested` (when server-side export is preferred).
- **Notes:** Server-side sort/pagination by default (matches `/api/v1/partners`). Client-side CSV export of the current dataset; XLSX/PDF export is a backend concern (out of scope). Row grouping deferred.

### `ui-dialog` (`UiDialogComponent`) & `UiConfirmService`
- **Base:** `@angular/cdk/dialog` (`Dialog`, focus trap, focus restore, scroll block).
- **`ui-dialog` inputs:** `title` *(required)*, `description`, `size` (`'sm' | 'md' | 'lg'`), `dismissible` (default: `true` — backdrop click + `Escape`). Slots: body (default content) and `[uiDialogFooter]`.
- **`UiConfirmService.confirm(options): Promise<boolean>`** — `options`: `{ title, message, confirmLabel?, cancelLabel?, tone?: 'default' | 'danger', requireText?: string }` (`requireText` forces typing a value, e.g. the partner name, before destructive confirms).
- **Usage:** `if (await this.confirm.confirm({ title: 'Delete partner?', message: partner.name, tone: 'danger' })) { ... }`

### `UiToastService` & `ui-toast-outlet`
- **Base:** `@angular/cdk/overlay` (global position, bottom-right desktop / bottom-center mobile).
- **API:** `success(message, options?)`, `info(...)`, `warning(...)`, `error(...)`, `dismiss(id)`, `clear()`. `options`: `{ title?, duration? (default 5000 ms; errors persist until dismissed), actionLabel?, action?: () => void }`.
- **Behavior:** Max 3 visible (FIFO queue), pause on hover/focus, `role="status"` (`aria-live="polite"`) — `error` uses `role="alert"`. `ui-toast-outlet` is placed once in `AppComponent`.

### `ui-checkbox` (`UiCheckboxComponent`)
- **Forms:** `ControlValueAccessor` (`boolean`).
- **Inputs:** `id`, `label`, `hint`, `indeterminate`, `disabled`, `errors`, `tooltip`, `tooltipPosition`.
- **Notes:** Native `<input type="checkbox">` visually restyled (keeps native semantics). Used by `ui-table` row selection.

### `ui-switch` (`UiSwitchComponent`)
- **Forms:** `ControlValueAccessor` (`boolean`).
- **Inputs:** `id`, `label`, `hint`, `size` (`'sm' | 'md'`), `disabled`, `tooltip`, `tooltipPosition`.
- **Notes:** `role="switch"` + `aria-checked`. Use for settings that apply immediately; use `ui-checkbox` inside forms that require a Submit.

### `ui-combobox` (`UiComboboxComponent<T>`)
- **Base:** `@angular/cdk/overlay` + `@angular/cdk/listbox` + `ActiveDescendantKeyManager` (WAI-ARIA combobox pattern).
- **Forms:** `ControlValueAccessor` (`T | null` in single mode, `readonly T[]` in multi mode).
- **Inputs:** `id`, `label`, `placeholder`, `options` (`readonly { label: string; value: T; description?: string; disabled?: boolean }[]`), `multiple`, `searchable` (default: `true`), `clearable`, `loading`, `minSearchLength`, `noResultsLabel`, `maxSelectedChips` (multi mode overflow `+N`), `errors`, `tooltip`, `tooltipPosition`.
- **Outputs:** `searchChange: string` (debounced 250 ms — enables async/server search).

### `ui-datepicker` (`UiDatepickerComponent`)
- **Base:** `@angular/cdk/overlay` + `@angular/cdk/a11y` (calendar grid with arrow-key navigation). No date library — native `Date` + `Intl.DateTimeFormat` (`pt-BR` display).
- **Forms:** `ControlValueAccessor` — ISO strings: `'YYYY-MM-DD'` (single) or `{ start: string | null; end: string | null }` (range).
- **Inputs:** `id`, `label`, `mode` (`'single' | 'range'`), `min`, `max`, `presets` (range shortcuts, e.g. `Last 7 days`, `This month`), `clearable`, `errors`, `tooltip`, `tooltipPosition`.
- **Notes:** Text entry (`dd/mm/aaaa`) is parsed and validated on blur; time picking is out of scope.

### `ui-breadcrumb` (`UiBreadcrumbComponent`)
- **Inputs:** `items` (`readonly { label: string; link?: string | readonly unknown[] }[]`) — last item renders as current page (`aria-current="page"`).
- **Notes:** `<nav aria-label="Breadcrumb">` + ordered list; collapses middle items to `…` on mobile.

---

## Component API Reference — Wave 2 (Planned)

### `ui-textarea` (`UiTextareaComponent`)
- **Forms:** `ControlValueAccessor` (`string`).
- **Inputs:** `id`, `label`, `placeholder`, `rows` (default: `3`), `autoResize` (via `@angular/cdk/text-field` `CdkTextareaAutosize`), `maxLength` (shows `n / max` counter), `hint`, `errors`, `tooltip`, `tooltipPosition`.

### `ui-radio-group` (`UiRadioGroupComponent<T>`)
- **Forms:** `ControlValueAccessor` (`T`).
- **Inputs:** `id`, `label`, `options` (`readonly { label: string; value: T; description?: string; disabled?: boolean }[]`), `orientation` (`'vertical' | 'horizontal'`), `variant` (`'default' | 'card'`), `errors`, `tooltip`, `tooltipPosition`.
- **Notes:** `role="radiogroup"` with roving `tabindex` (`FocusKeyManager`).

### `ui-tabs` / `ui-tab` (`UiTabsComponent`, `UiTabComponent`)
- **`ui-tabs` inputs / model:** `selectedIndex` (`model<number>`), `variant` (`'underline' | 'pill'`), `lazy` (default: `true` — renders tab content on first activation).
- **`ui-tab` inputs:** `label` *(required)*, `badge` (`number | null`), `disabled`, `tooltip`.
- **Notes:** WAI-ARIA tabs pattern (`role="tablist"`, arrow keys, `Home`/`End`) with `FocusKeyManager`.

### `ui-dropdown` (`UiDropdownComponent`)
- **Base:** `@angular/cdk/menu` (`CdkMenuTrigger`, `CdkMenu`, `CdkMenuItem`).
- **Inputs:** `items` (`readonly { label: string; value: string; tone?: 'default' | 'danger'; disabled?: boolean; dividerBefore?: boolean }[]`), `triggerLabel`, `triggerVariant` (`'button' | 'icon'` — `icon` renders a kebab with required `ariaLabel`), `align` (`'start' | 'end'`), `tooltip`, `tooltipPosition`.
- **Outputs:** `itemSelected: string`.

### `ui-progress` (`UiProgressComponent`)
- **Inputs:** `value` (`number | null` — `null` = indeterminate), `max` (default: `100`), `label`, `showValue`, `tone` (`'brand' | 'active' | 'pending' | 'danger'`), `size` (`'sm' | 'md'`).
- **Notes:** `role="progressbar"` with `aria-valuenow` / `aria-valuemax`; honors `prefers-reduced-motion`.

### `ui-file-upload` (`UiFileUploadComponent`)
- **Inputs:** `id`, `label`, `accept` (e.g. `'.csv,.xlsx,application/pdf'`), `multiple`, `maxSizeMb`, `maxFiles`, `hint`, `errors`, `files` (`readonly { file: File; progress: number | null; error?: string }[]` — driven by the parent), `disabled`.
- **Outputs:** `filesSelected: readonly File[]` (already validated), `fileRemoved: File`, `rejected: readonly { file: File; reason: 'type' | 'size' | 'count' }[]`.
- **Notes:** Native `<input type="file">` + drag-and-drop zone; upload transport (HTTP progress) stays in feature services. Image cropping is out of scope.

### `ui-transfer-list` (`UiTransferListComponent<T>`)
- **Base:** `@angular/cdk/listbox` (multi-select lists) + optional `@angular/cdk/drag-drop`.
- **Forms:** `ControlValueAccessor` (`readonly T[]` — assigned values).
- **Inputs:** `options` (`readonly { label: string; value: T; group?: string }[]`), `availableLabel` (default: `'Available'`), `assignedLabel` (default: `'Assigned'`), `searchable`, `loading`, `disabled`.
- **Notes:** Move selected / move all in both directions, per-list search filter, item counters (`tabular-nums`), full keyboard support. Replaces legacy permission, unit, and BI group assignment screens.
