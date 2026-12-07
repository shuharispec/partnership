---
issue: 23
title: "Wave A — Audit PartnerShipOld Warp/Homer Styles & Update DESIGN.md Tokens"
needs-prototype: false
status: Refin
---

# Spec #23 — Legacy Visual & Behavioral Parity Audit (`PartnerShipOld` → `DESIGN.md`)

> **Issue:** [#23](https://gitlab.com/wladimir_l_com/partnership/-/work_items/23) · **Phase:** [PLAN.md Phase 3.5](../../PLAN.md#phase-35--legacy-visual--behavioral-parity-partnershipold--homer-alignment) · **Related:** [DESIGN.md](../../DESIGN.md), [Spec #21](./issue-21.md)

---

## 1. Decisions Locked in Refinement

| Decision | Choice | Rationale |
| :--- | :--- | :--- |
| **Audit & Token Strategy** | **C + A** (Targeted extraction audit + Single-Theme replacement) | Extract actually used CSS & plugin behaviors from `PartnerShipOld` into `DESIGN.md` without dual-theme overhead |
| **Brand Palette** | **Warp** (`style-custom.css` overrides on Homer) | Matches the production Warp Solutions identity (`#213946`, `#ffbb00`, `#f25c0d`) over Homer's base |
| **Contrast Standard** | **3A — AA-tuned Warp/Homer** | Keep exact brand hues; adjust failing text/shade pairings to pass WCAG 2.1 AA (`≥ 4.5:1`) |
| **Iconography** | **Option A — Curated Inline SVG Registry (`ui-icon`)** | Map audited `fa-*` / `pe-7s-*` icons to Font Awesome Free SVG paths with zero font-file dependencies |

---

## 2. Audited `PartnerShipOld` Visual Tokens

Extracted from `PartnerShipOld/Views/Shared/_Layout.cshtml`, `Header.cshtml`, `_Navigation.cshtml`, `_Footer.cshtml`, `Content/style.css`, and `Content/style-custom.css`:

### 2.1 Colors (Warp/Homer + AA-Tuned Pairings)

| Semantic Token | Legacy Source (`PartnerShipOld`) | Target Hex (AA-Tuned) | Contrast / Notes |
| :--- | :--- | :--- | :--- |
| `primary` | Homer `.btn-primary` `#34495e` / Warp `#213946` | `#213946` | Warp slate-navy (`#ffffff` text: `11.8:1` AA) |
| `primary-hover` | `.btn-primary:hover` `#3f5872` | `#2c4b5c` | Elevated slate-navy hover |
| `primary-soft` | Light tint of `#213946` | `#edf2f5` | Selected row / active nav tint |
| `primary-border` | Muted slate border | `#b8c7d1` | Focus / active tile border |
| `accent` | Warp `.label-color-tema-1` `#ffbb00` | `#ffbb00` | Use dark `#213946` ink (`9.5:1` AA) — never white text |
| `accent-orange` | Warp `.color-laranja` `#f25c0d` | `#d94e06` | Darkened slightly for AA with `#ffffff` |
| `chrome` | Light sidebar/header (`#ffffff`) + `#eaeaea` border | `#ffffff` | Homer uses a light `#ffffff` sidebar (`#menu`) & `#ffffff` topbar (`#header`) |
| `canvas` | `#wrapper` `background: #f1f3f6` | `#f1f3f6` | Cool Homer app background |
| `canvas-subtle` | `.modal-header` / `.modal-footer` `#f7f9fa` | `#f7f9fa` | Panel/table header & modal chrome |
| `surface` | `.hpanel .panel-body` `#fff` | `#ffffff` | Card, table, dialog body |
| `border` | `#eaeaea` | `#eaeaea` | 1px crisp Homer structural divider |
| `border-strong` | Input / control borders | `#d1d5db` | Passes `3:1` UI component contrast |
| `ink` | Body text (`#6a6c6f` / `#34495e`) | `#34495e` | Primary headings & figures (`9.1:1` on `#fff`) |
| `ink-secondary` | Body copy | `#4b5563` | Secondary labels (`7.5:1` on `#fff`) |
| `ink-muted` | `.modal-header small` `#9d9fa2` | `#5c636a` | AA-tuned from `#9d9fa2` (`2.5:1` → `5.7:1` on `#f7f9fa`) |
| `status-active` | Homer `.btn-success` `#62cb31` | `#2f7d12` (bg `#eaf7e3`) | AA-tuned green for white text (`5.1:1`) & pills |
| `status-info` | Homer `.btn-info` `#3498db` | `#1d6fa5` (bg `#ebf5fb`) | AA-tuned Homer info blue (`5.3:1` with `#fff`) |
| `status-pending` | Homer `.btn-warning` `#ffb606` | `#8a5a00` (bg `#fff8e6`) | AA-tuned amber for text (`5.6:1`); `#ffb606` fills use `#213946` ink |
| `status-danger` | Homer `.btn-danger` `#e74c3c` | `#c0392b` (bg `#fdecea`) | Homer `.hmodal-danger` `#c0392b` (`5.6:1` with `#fff`) |

### 2.2 Typography, Radii, Elevation & Shell Dimensions

- **Font Family:** `'Open Sans', ui-sans-serif, system-ui, sans-serif` (400, 300, 600, 700 — self-hosted via `@fontsource/open-sans`, Apache-2.0/MIT-safe); `'JetBrains Mono'` retained for Tax IDs / technical IDs.
- **Radii (Homer crisp geometry):**
  - `xs`: `2px` (`.hpanel .panel-body` `border-radius: 2px`)
  - `sm`: `3px` (buttons, inputs, `.form-control`)
  - `md`: `4px` (`.color-line`, popovers, toasts)
  - `lg`: `5px` (`.modal-content` `border-radius: 5px`)
  - `full`: `9999px` (pills, switches, avatars)
- **Elevation:** Flat border-first (`box-shadow: none` on `hpanel`; subtle `0 0 1px rgba(0,0,0,0.1), 0 2px 4px rgba(0,0,0,0.2)` on modals/overlays).
- **Layout Shell (`_Layout.cshtml` + `style.css`):**
  - `#header`: fixed topbar `62px` height, `#ffffff`, `border-bottom: 1px solid #eaeaea`, topped by `.color-line` (`height: 4px` accent bar).
  - `#menu`: fixed left sidebar `180px`–`197px` width (`top: 62px`), `#ffffff` background, user profile block + `metismenu` collapsible tree.
  - `#wrapper`: `margin-left: 180px`, `background: #f1f3f6`, `border-left: 1px solid #eaeaea`.
  - `.footer`: fixed bottom bar (`#ffffff`, `border-top: 1px solid #eaeaea`, `padding: 10px 18px`, `left: 181px`).

---

## 3. Curated Icon Inventory (`ui-icon` SVG Registry)

Top icons audited across `PartnerShipOld/Views/**/*.cshtml` mapped to FOSS Font Awesome Free SVG paths:

| Legacy Class | Views Count | `ui-icon` Key | Usage |
| :--- | :-: | :--- | :--- |
| `fa-sign-out` | 40 | `sign-out` | Logout / close modal |
| `fa-check`, `pe-7s-check` | 20 | `check` | Save / confirm |
| `fa-calendar` | 18 | `calendar` | Datepicker / schedules |
| `fa-plus`, `pe-7s-plus` | 17 | `plus` | Create / add item |
| `fa-trash-o`, `fa-trash` | 16 | `trash` | Delete action |
| `fa-pencil`, `fa-edit` | 14 | `edit` | Edit row / record |
| `fa-play` | 11 | `play` | Execute / process |
| `fa-download` | 7 | `download` | Export / download |
| `fa-envelope` | 7 | `envelope` | Email / notifications |
| `fa-money` | 6 | `money` | Billing / financial |
| `fa-lock`, `fa-unlock-alt` | 9 | `lock` / `unlock` | Auth / permissions |
| `fa-filter` | 4 | `filter` | Table / list filters |
| `fa-cloud-upload`, `pe-7s-upload` | 7 | `upload` | File upload / dropzone |
| `fa-file-excel-o`, `pe-7s-file` | 10 | `file-excel` / `file` | Exports / documents |
| `fa-print` | 4 | `print` | Print report |
| `fa-bars`, `pe-7s-keypad`, `pe-7s-bell` | Shell | `bars`, `grid`, `bell` | Header controls |

---

## 4. Legacy-to-`ui-*` Parity Mapping (Waves B–D)

| Wave | Legacy Pattern | Target Angular Primitive | Visual & Behavioral Parity Notes |
| :---: | :--- | :--- | :--- |
| **B** | `#header`, `#menu`, `#wrapper`, `.footer`, `.color-line` | `AppComponent` shell | 62px fixed white header + `.color-line`, 197px white collapsible sidebar, `#f1f3f6` canvas, fixed footer |
| **B** | `.hpanel` (`panel-heading` + `panel-body`) | `ui-card` | `2px` radius, `1px solid #eaeaea`, `20px` body padding, no shadow, optional top accent bar |
| **C** | `DataTables` (53 views) | `ui-table` | Compact density, striped/bordered rows, top-left page-size + export buttons, top-right search, bottom info + pager |
| **C** | `Bootstrap btn` + `Ladda` (21 views) | `ui-button` | `3px` radius, Warp/Homer variants (`primary` `#213946`, `success`, `info`, `warning`, `danger`), inline spinner |
| **C** | `Select2` (37 views) | `ui-combobox` / `ui-select` | `3px` radius, inline search box inside dropdown, clear `×` button, multi-select tags |
| **C** | `SweetAlert` (34 views) | `ui-dialog` + `UiConfirmService` | `.color-line` top bar, `#f7f9fa` header/footer, centered icon (`warning`/`danger`/`success`), `5px` radius |
| **C** | `iCheck` (33) / `Switchery` (7) | `ui-checkbox` / `ui-switch` | Square `2px` iCheck-style checkbox; green/slate Switchery pill toggle |
| **C** | `Toastr` (7 views) | `UiToastService` | Top-right stack (Homer/Toastr default), solid semantic fill or left accent, progress timer bar |
| **D** | `bootstrap-datepicker`, `Tabs`, `Dropdown`, `Breadcrumb`, `Progress`, `Textarea`, `Radio`, `Dropzone`, `Dual-list` | Wave 2 `ui-*` primitives | `3px` inputs, `Open Sans` labels, `#f1f3f6`/`#ffffff` contrast, side-by-side screen verification |
