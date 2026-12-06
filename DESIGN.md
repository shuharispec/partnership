---
version: 2.0.0
name: Partnership Warp (Homer Parity)
description: AA-tuned Warp Solutions / Homer Admin Design System for Angular 19 and Tailwind CSS 3.4 (100% FOSS), visually aligned with PartnerShipOld.
colors:
  primary: "#213946"
  primary-hover: "#2C4B5C"
  primary-soft: "#EDF2F5"
  primary-border: "#B8C7D1"
  accent: "#FFBB00"
  accent-orange: "#D94E06"
  chrome: "#FFFFFF"
  chrome-elevated: "#F7F9FA"
  chrome-border: "#EAEAEA"
  canvas: "#F1F3F6"
  canvas-subtle: "#F7F9FA"
  surface: "#FFFFFF"
  border: "#EAEAEA"
  border-strong: "#D1D5DB"
  ink: "#34495E"
  ink-secondary: "#4B5563"
  ink-muted: "#5C636A"
  status-active: "#2F7D12"
  status-active-bg: "#EAF7E3"
  status-info: "#1D6FA5"
  status-info-bg: "#EBF5FB"
  status-pending: "#8A5A00"
  status-pending-bg: "#FFF8E6"
  status-danger: "#C0392B"
  status-danger-bg: "#FDECEA"
  tier-gold: "#8A5A00"
  tier-gold-bg: "#FFF8E6"
  tier-silver: "#34495E"
  tier-silver-bg: "#EDF2F5"
  tier-bronze: "#9A3412"
  tier-bronze-bg: "#FFF7ED"
typography:
  headline-lg:
    fontFamily: Open Sans
    fontSize: 28px
    fontWeight: 300
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Open Sans
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Open Sans
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  body-lg:
    fontFamily: Open Sans
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
  body-md:
    fontFamily: Open Sans
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
  body-sm:
    fontFamily: Open Sans
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
  label-md:
    fontFamily: Open Sans
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
  label-sm:
    fontFamily: Open Sans
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.02em
  mono-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
rounded:
  none: 0px
  xs: 2px
  sm: 3px
  md: 4px
  lg: 5px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    padding: 10px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    padding: 10px
  button-danger:
    backgroundColor: "{colors.status-danger}"
    textColor: "{colors.surface}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    padding: 10px
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 16px
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 10px
  badge:
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  tooltip:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.surface}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: 6px
  dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 24px
  toast:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 12px
  table-header:
    backgroundColor: "{colors.canvas-subtle}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.label-sm}"
    padding: 12px
  table-row-selected:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.ink}"
  checkbox-checked:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    size: 16px
  switch-track-on:
    backgroundColor: "{colors.primary}"
    rounded: "{rounded.full}"
    height: 20px
    width: 36px
  switch-track-off:
    backgroundColor: "{colors.border-strong}"
    rounded: "{rounded.full}"
    height: 20px
    width: 36px
  popover-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 4px
  option-active:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-hover}"
  tab-active:
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  progress-track:
    backgroundColor: "{colors.canvas-subtle}"
    rounded: "{rounded.full}"
    height: 8px
  dropzone:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.lg}"
    padding: 24px
---

# Partnership Warp (Homer Parity) — Design System Specification

> **Source of Truth:** This document defines the visual language, design tokens, and UI governance for the **Partnership** Angular SPA (`src/frontend/`), audited against `PartnerShipOld` in [Spec #23](./docs/specs/issue-23.md). It links directly from [architecture.md](./architecture.md) and is synchronized with [tailwind.config.js](./src/frontend/tailwind.config.js) and [COMPONENTS.md](./src/frontend/COMPONENTS.md).

## Overview

**Partnership Warp** aligns the Angular 19 + `@angular/cdk` design system with the legacy **Warp Solutions / Homer** interface (`PartnerShipOld`) so the migration is visually and behaviorally imperceptible to end users. It pairs a **light `#FFFFFF` topbar & sidebar** (`chrome`) separated by `#EAEAEA` hairlines and `.color-line` accents with a **cool `#F1F3F6` canvas** (`canvas`), flat `2px`-radius white `hpanel` surfaces (`surface`), and **Warp slate-navy** (`#213946`) + **amber** (`#FFBB00`) accents — all AA-tuned to pass WCAG 2.1 AA contrast.

- **Audience:** B2B operations managers, partner analysts, and reviewers inspecting partner health.
- **Emotional Tone:** Trustworthy, structured, editorial clarity — never flashy or cluttered.
- **Accessibility Target:** WCAG 2.1 AA minimum (≥ 4.5:1 text contrast, visible keyboard focus rings, semantic ARIA roles).

## Colors

### Brand & Chrome
- **Primary (`#213946` / `primary`):** Warp Slate-Navy — reserved for primary CTAs (`Save`, `New Partner`), focus rings, and active route indicators. Hover shifts to `#2C4B5C` (`primary-hover`).
- **Accent (`#FFBB00` / `accent`, `#D94E06` / `accent-orange`):** Warp brand highlight colors (`#FFBB00` must always pair with `#213946` dark ink for WCAG AA contrast).
- **Chrome (`#FFFFFF` / `chrome`):** Light persistent topbar (`62px`) and sidebar (`180px–197px`) bounded by `#EAEAEA` hairlines and topped with a `.color-line` accent bar, matching `PartnerShipOld`.

### Surfaces & Ink
- **Canvas (`#F1F3F6` / `canvas`):** Cool Homer workspace background (`#wrapper`) framing white panels.
- **Surface (`#FFFFFF` / `surface`):** Flat `hpanel` containers (cards, data tables, auth panels, drawers) bounded by `1px` crisp borders (`#EAEAEA` / `border`). Subtle headers/footers use `#F7F9FA` (`canvas-subtle`).
- **Ink (`#34495E` / `ink`):** Primary headings and tabular figures; secondary labels use `#4B5563` (`ink-secondary`) and metadata uses `#5C636A` (`ink-muted`, AA-tuned from legacy `#9D9FA2`).

### Domain Semantics (Status & Tier)
- **Active (`#2F7D12` on `#EAF7E3`):** AA-tuned Homer emerald (`#62CB31` hue) for active partners and positive confirmations.
- **Info (`#1D6FA5` on `#EBF5FB`):** AA-tuned Homer info blue (`#3498DB` hue) for informational actions and accents.
- **Pending (`#8A5A00` on `#FFF8E6`):** AA-tuned amber for pending onboarding and review warnings.
- **Suspended / Error (`#C0392B` on `#FDECEA`):** Homer crimson for suspended partners, destructive actions, and validation/API errors.
- **Partner Tiers:** Distinct tinted pills — **Gold** (`#8A5A00` on `#FFF8E6`), **Silver** (`#34495E` on `#EDF2F5`), and **Bronze** (`#9A3412` on `#FFF7ED`).

## Typography

- **UI & Headings (`Open Sans`):** Self-hosted FOSS `Open Sans` (300, 400, 600, 700) matching `PartnerShipOld` (`headline-lg` 28px light, `body-md` 13px).
- **Technical Identifiers (`JetBrains Mono`):** Used exclusively for Tax IDs, correlation IDs, and API/code snippets (`mono-sm`).
- **Tabular Figures (`tabular-nums`):** Mandatory on all KPI counters, table numbers, and pagination counts to prevent horizontal jitter.

## Layout

- **Application Shell:** Homer-aligned shell — fixed `62px` white topbar with `.color-line` accent, collapsible `180px–197px` white sidebar (`#menu`), `#F1F3F6` fluid `<main>` workspace (`#wrapper`), and fixed footer. Stacks cleanly on mobile (`< 1024px`).
- **Content Container:** Fluid workspace with `20px–24px` padding and `20px–25px` vertical rhythm between `hpanel` bands.
- **Spacing Scale:** 4px/8px grid (`4px`, `8px`, `16px`, `24px`, `32px`).

## Elevation & Depth

- **Flat & Border-First:** Hierarchy relies on contrast between `canvas` (`#F1F3F6`), `surface` (`#FFFFFF`), and `1px solid border` (`#EAEAEA`), with `box-shadow: none` on `hpanel` cards.
- **Shadows:** Floating overlay panels (`ui-combobox`, `ui-datepicker`, `ui-dropdown`, `ui-toast`) and modals (`ui-dialog`) use subtle Homer elevation (`0 0 1px rgba(0,0,0,0.1), 0 2px 4px rgba(0,0,0,0.2)`).
- **Overlay Layering (z-index):** content `0` → sticky table header `10` → floating panels & tooltips `40` → drawer/dialog backdrop + surface `50` → toasts `60`. All overlays render inside the `@angular/cdk` overlay container, never inline.
- **No Glassmorphism or Mesh Gradients:** Solid surfaces preserve crispness and fast paint times.

## Shapes

- **Panels (`xs` = `2px`):** `ui-card` (`hpanel`) and `ui-table` containers use crisp `2px` corners.
- **Interactive Controls (`sm` = `3px`):** Buttons, inputs, selects, comboboxes, datepicker fields, and textareas use `3px` corners matching Bootstrap 3 / Homer.
- **Popovers & Toasts (`md` = `4px`):** Floating panels, alert banners, toasts, and `.color-line` accents use `4px` corners.
- **Dialogs (`lg` = `5px`):** Modal surfaces (`ui-dialog`, `.modal-content`) and drawers use `5px` corners.
- **Badges & Status Pills (`full` = `9999px`):** Status, role, and tier tags, switch tracks, progress bars, and combobox selection chips use full pills.

## Components

All reusable UI primitives live in `src/frontend/src/app/shared/ui/` with the `ui-` selector prefix and are cataloged (with full API contracts and status) in [COMPONENTS.md](./src/frontend/COMPONENTS.md). Stable primitives are live-previewed at `/design-system`. Interactive overlays and accessibility mechanics are built on **`@angular/cdk`** (`MIT`, headless) so every primitive keeps the Ledger visual language — no third-party theme is ever imported. The rollout is planned in waves in [Spec #21](./docs/specs/issue-21.md).

### Cross-Cutting: Tooltip as a Property
- **`[tooltip]` / `tooltipPosition`:** Not a wrapper component — a shared directive (`UiTooltipDirective`) exposed on every interactive primitive through `hostDirectives`. Dark `chrome` bubble, `body-sm` text, `6px` corners, auto-flip on viewport edges, 300 ms hover delay, immediate on keyboard focus, `Escape` to dismiss. Works on disabled controls to explain *why* an action is unavailable.

### Stable
- **`ui-button`:** `primary`, `secondary`, `ghost`, `danger`, `chrome` variants; `sm`, `md`, `lg` sizes; built-in loading spinner and accessible `disabled` state.
- **`ui-input` & `ui-select`:** Standardized form controls with labels, hints, `aria-invalid`, and inline validation messages.
- **`ui-badge`:** Semantic status (`active`, `pending`, `danger`) and tier (`gold`, `silver`, `bronze`) pills.
- **`ui-card` & `ui-stat-card`:** Structured containers and KPI metric tiles with `tabular-nums`.
- **`ui-alert`:** `role="alert"` banners (`error`, `warning`, `success`, `info`) with optional action slot (`Retry`).
- **`ui-empty-state`:** Structured zero-data and filter-miss placeholder with optional primary CTA.
- **`ui-drawer`:** Accessible slide-over panel with backdrop, Escape-key close, and sticky header/footer.

### Wave 1 — High-Frequency Primitives (planned)
- **`ui-table`:** `cdk-table` grid inside a `12px` surface; `canvas-subtle` header with `label-sm` uppercase tracking; `1px` `border` row dividers; `primary-soft` selected rows; numeric columns end-aligned with `tabular-nums`; built-in loading skeleton rows, `ui-empty-state`, and `ui-alert` error state; server-side sort + pagination; CSV export.
- **`ui-dialog` & `UiConfirmService`:** Centered `surface` modal (`sm` 400px / `md` 560px / `lg` 720px) with focus trap and focus restore. Destructive confirms use the `danger` button and may require typing the record name.
- **`ui-toast`:** Bottom-right stack (max 3) on `surface` with a `4px` left accent in the semantic status color; errors persist until dismissed.
- **`ui-checkbox` & `ui-switch`:** Native semantics restyled — `primary` fill when checked, `border-strong` when off, visible `focus-visible` ring; switch uses `role="switch"`.
- **`ui-combobox`:** Input-styled trigger with searchable `popover-panel`; `option-active` highlight; multi-select renders removable full-pill chips with `+N` overflow.
- **`ui-datepicker`:** Input-styled field with calendar `popover-panel`; today outlined in `primary`, selected day filled `primary`, range interior tinted `primary-soft`; `pt-BR` display, ISO values.
- **`ui-breadcrumb`:** `body-sm` `ink-muted` trail with `/` separators; current page in `ink` with `aria-current`.

### Wave 2 — Secondary Primitives (planned)
- **`ui-textarea`:** Same shell as `ui-input`, optional auto-resize and `n / max` counter.
- **`ui-radio-group`:** Default (inline circles) and `card` variants (bordered tiles, `primary-border` when selected).
- **`ui-tabs`:** `underline` (2px `primary` active indicator) and `pill` (`primary-soft` active) variants; keyboard arrow navigation.
- **`ui-dropdown`:** `cdk-menu` action menu on `popover-panel`; `danger` items in `status-danger`.
- **`ui-progress`:** Full-pill `8px` track in `canvas-subtle` with semantic fill; indeterminate shimmer disabled under `prefers-reduced-motion`.
- **`ui-file-upload`:** Dashed `border-strong` dropzone on `canvas` (turns `primary-border` + `primary-soft` on drag-over) with per-file rows and `ui-progress`.
- **`ui-transfer-list`:** Two side-by-side `12px` surfaces (`Available` / `Assigned`) with search, counters, and central move controls; stacks vertically on mobile.
- **`ui-input` masks:** `cpf`, `cnpj`, `taxId`, `phone`, `cep`, `currency` — formatted display, normalized raw value in the form model.

## Do's and Don'ts

- **Do** consume semantic tokens (`bg-brand`, `bg-canvas`, `text-ink`, `border-edge`) mapped in `tailwind.config.js` rather than arbitrary hex codes.
- **Do** use shared `ui-*` primitives from `src/app/shared/ui/` instead of duplicating raw `<button>`, `<input>`, or alert markup (Anti-Raw-HTML rule).
- **Do** update both `COMPONENTS.md` and `/design-system` whenever a primitive is added or modified, and promote it from **Planned** to **Stable** only after both are in place.
- **Do** expose contextual help through the `tooltip` property of the primitive itself; **Don't** create wrapper tooltip elements or use the native `title` attribute.
- **Do** confirm every destructive action through `UiConfirmService` and report async outcomes through `UiToastService` (never `window.alert` / `window.confirm`).
- **Do** build overlays on `@angular/cdk` primitives; **Don't** add jQuery plugins or themed UI kits (Material, PrimeNG, Bootstrap) to replicate legacy `PartnerShipOld` widgets.
- **Don't** introduce purple, violet, or indigo hues as brand accents.
- **Don't** mix unaligned corner radii or drop `focus-visible` outlines on interactive controls.
- **Don't** omit `empty`, `loading`, and `error` states when designing or prototyping a screen.
