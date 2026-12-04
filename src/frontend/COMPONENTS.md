# UI Component Dictionary (`COMPONENTS.md`)

> Single source of truth for the **Partnership Ledger** UI primitives (`src/app/shared/ui/`).
> **Rules:**
> 1. Follow the **Anti-Raw-HTML** principle from `prototype-rules.md` — always reuse these primitives instead of duplicating raw HTML styles.
> 2. All visual tokens come from [DESIGN.md](../../DESIGN.md) via `tailwind.config.js`.
> 3. Every component listed below is live-previewed at `/design-system`.

---

## Summary Table

| Primitive | Selector | File | Primary Use |
| :--- | :--- | :--- | :--- |
| Button | `ui-button` | `src/app/shared/ui/ui-button.component.ts` | Primary, secondary, ghost, danger, and dark-chrome actions |
| Input | `ui-input` | `src/app/shared/ui/ui-input.component.ts` | Accessible text/email/password/search form control (`ControlValueAccessor`) |
| Select | `ui-select` | `src/app/shared/ui/ui-select.component.ts` | Accessible dropdown selector (`ControlValueAccessor`) |
| Badge | `ui-badge` | `src/app/shared/ui/ui-badge.component.ts` | Partner Status, Tier, and Role semantic pills |
| Card | `ui-card` | `src/app/shared/ui/ui-card.component.ts` | Elevated white surface container with warm border |
| Stat Card | `ui-stat-card` | `src/app/shared/ui/ui-stat-card.component.ts` | KPI counter tile with `tabular-nums` and skeleton loading state |
| Alert | `ui-alert` | `src/app/shared/ui/ui-alert.component.ts` | `role="alert"` status banner with optional error code & retry action |
| Empty State | `ui-empty-state` | `src/app/shared/ui/ui-empty-state.component.ts` | Structured zero-data / empty search placeholder with optional CTA |
| Drawer | `ui-drawer` | `src/app/shared/ui/ui-drawer.component.ts` | Accessible slide-over dialog with Escape-key dismissal |

---

## Component API Reference

### `ui-button` (`UiButtonComponent`)
- **Inputs:**
  - `variant`: `'primary' | 'secondary' | 'ghost' | 'danger' | 'chrome'` (default: `'primary'`)
  - `size`: `'sm' | 'md' | 'lg'` (default: `'md'`)
  - `type`: `'button' | 'submit' | 'reset'` (default: `'button'`)
  - `disabled`: `boolean` (default: `false`)
  - `loading`: `boolean` (default: `false`)
  - `fullWidth`: `boolean` (default: `false`)
  - `ariaLabel`: `string | undefined`
- **Outputs:** `clicked: MouseEvent`

### `ui-input` (`UiInputComponent`)
- **Forms:** Implements `ControlValueAccessor` (compatible with `formControlName` and `ngModel`).
- **Inputs:** `id`, `label`, `type` (`'text' | 'email' | 'password' | 'search'`), `placeholder`, `autocomplete`, `hint`, `ariaLabel`, `monospace` (`boolean`), `errors` (`readonly string[]`).

### `ui-select` (`UiSelectComponent`)
- **Forms:** Implements `ControlValueAccessor` (compatible with `formControlName` and `ngModel`).
- **Inputs:** `id`, `label`, `options` (`readonly (string | { label: string; value: string })[]`), `emptyOptionLabel`, `ariaLabel`, `errors` (`readonly string[]`).

### `ui-badge` (`UiBadgeComponent`)
- **Inputs:** `tone`: `'active' | 'pending' | 'danger' | 'gold' | 'silver' | 'bronze' | 'brand' | 'neutral'` (default: `'neutral'`).

### `ui-card` (`UiCardComponent`)
- **Inputs:** `padding`: `'none' | 'sm' | 'md' | 'lg'` (default: `'md'`).

### `ui-stat-card` (`UiStatCardComponent`)
- **Inputs:** `label` *(required)*, `value` *(required)*, `tone`: `'default' | 'active' | 'pending' | 'brand' | 'danger'`, `loading` (`boolean`).

### `ui-alert` (`UiAlertComponent`)
- **Inputs:** `tone`: `'error' | 'warning' | 'success' | 'info'` (default: `'error'`), `title`, `message` *(required)*, `code`, `actionLabel`.
- **Outputs:** `actionClicked: void`

### `ui-empty-state` (`UiEmptyStateComponent`)
- **Inputs:** `title` *(required)*, `description`, `actionLabel`.
- **Outputs:** `actionClicked: void`

### `ui-drawer` (`UiDrawerComponent`)
- **Inputs:** `title` *(required)*, `subtitle`, `ariaLabel`.
- **Outputs:** `closed: void` (emits on Close button click or `Escape` key).
