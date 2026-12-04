---
version: 1.0.0
name: Partnership Ledger
description: Warm, high-contrast B2B Partner Management & Onboarding Design System built on Angular 19 and Tailwind CSS 3.4 (100% FOSS).
colors:
  primary: "#0F766E"
  primary-hover: "#115E59"
  primary-soft: "#F0FDFA"
  primary-border: "#99F6E4"
  chrome: "#020617"
  chrome-elevated: "#0F172A"
  chrome-border: "#1E293B"
  canvas: "#FAFAF9"
  canvas-subtle: "#F5F5F4"
  surface: "#FFFFFF"
  border: "#E7E5E4"
  border-strong: "#D6D3D1"
  ink: "#0F172A"
  ink-secondary: "#475569"
  ink-muted: "#64748B"
  status-active: "#047857"
  status-active-bg: "#ECFDF5"
  status-pending: "#B45309"
  status-pending-bg: "#FFFBEB"
  status-danger: "#BE123C"
  status-danger-bg: "#FFF1F2"
  tier-gold: "#A16207"
  tier-gold-bg: "#FEFCE8"
  tier-silver: "#334155"
  tier-silver-bg: "#F1F5F9"
  tier-bronze: "#9A3412"
  tier-bronze-bg: "#FFF7ED"
typography:
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.02em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.45
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.04em
  mono-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
rounded:
  none: 0px
  sm: 6px
  md: 8px
  lg: 12px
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
---

# Partnership Ledger — Design System Specification

> **Source of Truth:** This document defines the visual language, design tokens, and UI governance for the **Partnership** Angular SPA (`src/frontend/`). It links directly from [architecture.md](./architecture.md) and is synchronized with [tailwind.config.js](./src/frontend/tailwind.config.js) and [COMPONENTS.md](./src/frontend/COMPONENTS.md).

## Overview

**Partnership Ledger** is a calm, high-contrast B2B operational workspace designed for partner onboarding, tier governance, and lifecycle auditing. Its visual character pairs a **deep obsidian navigation rail** (`chrome`) with a **warm limestone ledger canvas** (`canvas`) and crisp white data surfaces (`surface`), using **deep teal** (`primary`) strictly for primary actions and active navigation states.

- **Audience:** B2B operations managers, partner analysts, and reviewers inspecting partner health.
- **Emotional Tone:** Trustworthy, structured, editorial clarity — never flashy or cluttered.
- **Accessibility Target:** WCAG 2.1 AA minimum (≥ 4.5:1 text contrast, visible keyboard focus rings, semantic ARIA roles).

## Colors

### Brand & Chrome
- **Primary (`#0F766E` / `primary`):** Deep Ledger Teal — reserved for primary CTAs (`New Partner`, `Save`), focus rings, and active route indicators. Hover deepens to `#115E59` (`primary-hover`).
- **Chrome (`#020617` / `chrome`):** Deep Slate-Obsidian for the persistent navigation rail, anchoring workspace orientation without competing with ledger data.

### Surfaces & Ink
- **Canvas (`#FAFAF9` / `canvas`):** Warm limestone page background that reduces glare compared to stark `#FFFFFF`.
- **Surface (`#FFFFFF` / `surface`):** Elevated containers (KPI cards, data tables, auth cards, drawers) bounded by subtle `1px` warm borders (`#E7E5E4` / `border`).
- **Ink (`#0F172A` / `ink`):** Primary text and tabular figures; secondary labels use `#475569` (`ink-secondary`) and metadata uses `#64748B` (`ink-muted`).

### Domain Semantics (Status & Tier)
- **Active (`#047857` on `#ECFDF5`):** Operational emerald for active partners and positive confirmations.
- **Pending (`#B45309` on `#FFFBEB`):** Warm amber for pending onboarding and review warnings.
- **Suspended / Error (`#BE123C` on `#FFF1F2`):** Crisp crimson for suspended partners, destructive actions, and validation/API errors.
- **Partner Tiers:** Distinct tinted pills — **Gold** (`#A16207` on `#FEFCE8`), **Silver** (`#334155` on `#F1F5F9`), and **Bronze** (`#9A3412` on `#FFF7ED`).

## Typography

- **UI & Headings (`Plus Jakarta Sans`):** Geometric clarity with tight display tracking (`-0.02em`) on page headers (`headline-md` / `headline-lg`).
- **Technical Identifiers (`JetBrains Mono`):** Used exclusively for Tax IDs, correlation IDs, and API/code snippets (`mono-sm`).
- **Tabular Figures (`tabular-nums`):** Mandatory on all KPI counters, table numbers, and pagination counts to prevent horizontal jitter.

## Layout

- **Application Shell:** Responsive two-region shell — stacked header/nav on mobile (`< 1024px`) and fixed `256px` (`w-64`) dark sidebar + fluid `<main>` workspace on desktop (`lg:`).
- **Content Container:** Centered `max-w-7xl` (`1280px`) with `px-4 sm:px-6 lg:px-8 py-8` and `24px` (`space-y-6`) vertical rhythm between bands.
- **Spacing Scale:** Strictly 4px/8px grid (`4px`, `8px`, `16px`, `24px`, `32px`).

## Elevation & Depth

- **Tonal & Border-First:** Hierarchy relies primarily on contrast between `canvas` (`#FAFAF9`), `surface` (`#FFFFFF`), and `1px solid border` (`#E7E5E4`).
- **Shadows:** Minimal `shadow-sm` on cards and buttons; `shadow-2xl` reserved exclusively for modal backdrops and slide-over drawers (`ui-drawer`).
- **No Glassmorphism or Mesh Gradients:** Solid surfaces preserve crispness and fast paint times.

## Shapes

- **Interactive Controls (`md` = `8px`):** Buttons, inputs, selects, and alert banners use `8px` corners for tactile consistency.
- **Containers (`lg` = `12px`):** Cards, tables, and auth panels use `12px` corners.
- **Badges & Status Pills (`full` = `9999px`):** Status, role, and tier tags use full pills with a subtle `1px` border.

## Components

All reusable UI primitives live in `src/frontend/src/app/shared/ui/` with the `ui-` selector prefix and are cataloged in [COMPONENTS.md](./src/frontend/COMPONENTS.md) and live-previewed at `/design-system`:

- **`ui-button`:** `primary`, `secondary`, `ghost`, `danger` variants; `sm`, `md`, `lg` sizes; built-in loading spinner and accessible `disabled` state.
- **`ui-input` & `ui-select`:** Standardized form controls with labels, hints, `aria-invalid`, and inline validation messages.
- **`ui-badge`:** Semantic status (`active`, `pending`, `suspended`, `info`) and tier (`gold`, `silver`, `bronze`) pills.
- **`ui-card` & `ui-stat-card`:** Structured containers and KPI metric tiles with `tabular-nums`.
- **`ui-alert`:** `role="alert"` banners (`error`, `warning`, `success`, `info`) with optional action slot (`Retry`).
- **`ui-empty-state`:** Structured zero-data and filter-miss placeholder with optional primary CTA.
- **`ui-drawer`:** Accessible slide-over panel with backdrop, Escape-key close, and sticky header/footer.

## Do's and Don'ts

- **Do** consume semantic tokens (`bg-brand`, `bg-canvas`, `text-ink`, `border-edge`) mapped in `tailwind.config.js` rather than arbitrary hex codes.
- **Do** use shared `ui-*` primitives from `src/app/shared/ui/` instead of duplicating raw `<button>`, `<input>`, or alert markup (Anti-Raw-HTML rule).
- **Do** update both `COMPONENTS.md` and `/design-system` whenever a primitive is added or modified.
- **Don't** introduce purple, violet, or indigo hues as brand accents.
- **Don't** mix unaligned corner radii or drop `focus-visible` outlines on interactive controls.
- **Don't** omit `empty`, `loading`, and `error` states when designing or prototyping a screen.
