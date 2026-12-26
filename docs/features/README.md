# Living Feature Specs ("Current Photo")

Canonical, current-state documentation of implemented functional capabilities in **PartnerShip**, following ShuhariSpec's Living Feature Specs vs. Delta standard (`.agents/rules/kanban-workflow.md` + `/refin`).

## Elastic 2-Level Hierarchy

- **Simple domain** (<= ~250 lines and <= 3 capabilities): `docs/features/<domain>.md`
- **Composite domain** (> ~250 lines or > 3 independent capabilities):
  - `docs/features/<domain>/_index.md` (domain overview, shared actors/entities, capabilities map)
  - `docs/features/<domain>/<capability>.md` (current behavior, consolidated BDD scenarios, business rules, contracts/UI links; history tracked via `git log`)

## Domain Map

| Domain | Spec Path | Scope |
| :--- | :--- | :--- |
| **Authentication & Identity** | [`auth.md`](./auth.md) | Login, JWT, ASP.NET Core Identity, `Admin` / `Partner` roles (`People -> PartnerShipUsers -> Partners`) |
| **People & Partners** | [`people-partners.md`](./people-partners.md) | Unified People & Partners directory, partner CRUD, role assignment, validation |
| **Cap Table & Dashboard** | [`cap-table.md`](./cap-table.md) | Equity ledger summary, ownership breakdown, executive KPIs |
| **Treasury & Quota Lots** | [`treasury.md`](./treasury.md) | Quota lot inventory (`Treasury` / `Partner`), Treasury Intake (Aporte), and Write-Off (Baixa) |
| **Campaigns** | [`campaigns/_index.md`](./campaigns/_index.md) | Campaign lifecycle, listing/creation/publishing, detail view & adhesion simulator |
| **Public Environments Access** | [`public-environments-access.md`](./public-environments-access.md) | Opt-in `$0` HTTPS Cloudflare Tunnel exposure for `dev`/`staging`/`preprod`/`prod`, `env_up.py --public`/`urls`, edge security headers & auth rate limiting |
| **i18n & Localization (pt-BR / en)** | [`i18n-localization.md`](./i18n-localization.md) | Transloco runtime i18n (`pt-BR` default + `PT \| EN` switcher), BRL/number/date formatting, canonical error codes & additive 400 `errorCodes` |

> **UI / Design System Photo:** Visual tokens and reusable UI primitives live in [`DESIGN.md`](../../DESIGN.md) and [`src/frontend/COMPONENTS.md`](../../src/frontend/COMPONENTS.md) (not duplicated here).

## Environment-to-Git Mapping (`/photo` / `/refin photo`)

- **`local`** -> Active working tree (`feature/*`, `fix/*`, `chore/*`)
- **`dev`** -> `origin/dev` (deployed automatically by `deploy:dev`; `feature/*` stays alive during QA)
- **`staging`** -> `origin/main` (deployed automatically by `deploy:staging` on selective promotion of `Done` branches)
- **`preprod`** -> Latest `v*-rc.*` release-candidate tag
- **`prod`** -> Latest `v*.*.*` stable release tag
