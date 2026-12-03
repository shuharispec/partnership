---
issue: 16
title: "Phase 3: Frontend Auth Integration & Playwright E2E Suite"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #16 — Frontend Auth Integration & Playwright E2E Suite

> **Issue:** [#16](https://gitlab.com/wladimir_l_com/partnership/-/work_items/16) · **Related:** [PLAN.md](../../PLAN.md), [Spec #14](./issue-14.md), [Spec #15](./issue-15.md)

---

## 1. Goal & Scope

Connect the Angular 19 SPA (`src/frontend/`) to the JWT Bearer authentication backend (`/api/v1/auth/login`, `/api/v1/auth/register`) and deliver an automated **Playwright (`Apache-2.0`) E2E smoke suite** covering authentication and Partner CRUD journeys locally and in GitLab CI.

### In Scope
1. **Angular Authentication State, Guard & Interceptor (`src/frontend/src/app/core/`):**
   - `models/auth.models.ts`: `LoginRequest`, `RegisterRequest`, `AuthResponse`, `AuthSession`.
   - `services/auth.service.ts`: Signals-based session store (`session`, `isAuthenticated`, `isAdmin`, `userEmail`, `roles`), `localStorage` persistence with automatic expiration checks, `login()`, `register()`, and `logout()`.
   - `interceptors/auth.interceptor.ts`: attaches `Authorization: Bearer <token>` to `/api/` requests; clears session and redirects to `/login` on `401 Unauthorized` (outside `/api/v1/auth/`).
   - `guards/auth.guard.ts`: `authGuard` (protects `/partners`, redirects unauthenticated users to `/login`) and `guestGuard` (redirects authenticated users from `/login` and `/register` to `/partners`).
2. **Login & Register Screens + App Shell Auth Controls (`src/frontend/src/app/features/auth/`):**
   - `LoginComponent` (`/login`): clean reactive form with email/password validation, RFC 7807 error banner, link to `/register`, and a subtle local dev demo credentials hint (`admin@partnership.local`).
   - `RegisterComponent` (`/register`): full name (optional), email, password (min 8 chars + upper/lower/digit), RFC 7807 field error rendering, link to `/login`.
   - `AppComponent`: shows authenticated user email, role pill (`Admin` / `Operator`), and `Sign out` button in the sidebar; renders full-viewport auth layout on `/login` and `/register`.
   - `PartnerListComponent`: hides `Delete` button for non-`Admin` users (matching backend `PartnerAdmin` policy).
3. **Playwright E2E Suite (`src/frontend/e2e/` + `playwright.config.ts`) & GitLab CI:**
   - Add `@playwright/test` (`1.50.1`, `Apache-2.0`) to `src/frontend/package.json` (`npm run e2e`).
   - `e2e/partners.spec.ts`: covers unauthenticated redirect (`/partners` → `/login`), login/register flow, Partner create + validation error handling (`400 ValidationProblemDetails`), search/tier/status filtering, edit tier/status, and sign out.
   - Add `frontend:e2e` job (`mcr.microsoft.com/playwright:v1.50.1-noble`) to `.gitlab-ci.yml`.
4. **Live Dev Verification:**
   - Rebuild full Dev Docker stack (`python scripts/deploy/env_up.py dev --build`) and verify live Login (`admin@partnership.local` / `Admin123!ChangeMe`) + Create Partner + List in the browser on `http://localhost:4201`.

---

## 2. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | Unauthenticated `/partners` redirects to `/login`; valid JWT grants full Partner CRUD | Browser verification on `http://localhost:4201` + Playwright E2E |
| 2 | `npm run typecheck`, `npm test` (Vitest), and `npm run build` pass | Executed locally and in `frontend:build-test` CI job |
| 3 | Playwright E2E smoke suite passes cleanly | `npm run e2e` in `frontend:e2e` CI job (`mcr.microsoft.com/playwright:v1.50.1-noble`) |

---

## 3. Handoff Readiness

- **Needs Prototype?** `false` (Auth screens & E2E tests following `#15` design system).
- **Next Stage on Approval:** Commit & merge `refin/16-frontend-auth-playwright-e2e` → `main`, then implement on `feature/16-frontend-auth-playwright-e2e`.
