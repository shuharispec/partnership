# Prototype & Design System Rules — Partnership

> Configuration read by `/pro` v2 before creating or updating UI screens and primitives in `src/frontend/`.

## 1. Project Identity & Stack

- **Project Name:** `Partnership`
- **Framework:** `Angular 19.2 (Standalone Components, Signals, @if/@for)`
- **Styling:** `Tailwind CSS 3.4` with CSS custom properties synced from `DESIGN.md`
- **Design Spec (Tokens):** `../../DESIGN.md`
- **Component Dictionary:** `./COMPONENTS.md`
- **Shared UI Directory:** `./src/app/shared/ui/`
- **Showcase Route:** `/design-system` (`./src/app/features/design-system/design-system-showcase.component.ts`)
- **Mock State Service:** `./src/app/shared/services/mock-state.service.ts`
- **Preview Command:** `npm start`

## 2. Layout & Grid Rules

- **App Shell:** Responsive navigation rail (`lg:w-64 bg-chrome`) + main workspace (`bg-canvas text-ink`).
- **Page Container:** `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6`.
- **Grid System:** Tailwind CSS Grid (`grid-cols-1`, `sm:grid-cols-2`, `lg:grid-cols-4`).
- **Token Policy:** Use semantic Tailwind tokens (`bg-brand`, `bg-canvas`, `bg-surface`, `border-edge`, `text-ink`) defined in `tailwind.config.js` rather than arbitrary hex values.

## 3. Component & Naming Conventions

- **Selector Prefix:** `ui-` for Design System primitives (`[tooltip]`, `ui-button`, `ui-input`, `ui-select`, `ui-badge`, `ui-card`, `ui-stat-card`, `ui-alert`, `ui-empty-state`, `ui-drawer`, `ui-table`, `ui-dialog`, `ui-toast-outlet`, `ui-checkbox`, `ui-switch`, `ui-combobox`, `ui-datepicker`, `ui-breadcrumb`, `ui-textarea`, `ui-radio-group`, `ui-tabs`, `ui-tab`, `ui-dropdown`, `ui-progress`, `ui-file-upload`, `ui-transfer-list`); `app-` for feature screens.
- **Planned Primitives:** Wave 0–2 primitives (`[tooltip]`, `ui-table`, `ui-dialog`, `ui-combobox`, `ui-datepicker`, etc.) are listed with status in `COMPONENTS.md`; do not consume them in feature screens until marked **Stable**.
- **Tooltip Property:** Contextual hints use the `tooltip` / `tooltipPosition` inputs of the `ui-*` primitive itself (never wrapper elements or native `title`).
- **Anti-Raw-HTML Rule:** Always use `ui-*` primitives from `src/app/shared/ui/` instead of duplicating raw `<button>`, `<input>`, `<select>`, or alert `<div>` styles.
- **Mandatory Showcase Sync:** Every new primitive or variant must be added to `COMPONENTS.md` and demonstrated in `/design-system`.

## 4. State Management (`MockStateService`)

- Supported states: `filled` | `empty` | `loading` | `error`.
- Prototype screens and the `/design-system` Showcase inject `MockStateService` and render state-specific layouts reactively via Angular Signals.

## 5. Optional Modules

- **Simplex Directory:** `none`
- **Virtual Components Directory:** `none`
- **Navigation Map:** `none`
- **Custom Build Workflow:** `none`
