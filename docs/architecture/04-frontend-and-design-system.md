---
topic: 04-frontend-and-design-system
status: accepted
lastVerified: "2026-12-31"
openQuestions: []
---

# 04. Frontend e Design System

> **Projeto:** `PartnerShip` | **Status:** `accepted` | **Referência:** [DESIGN.md](../../DESIGN.md)

## 1. Stack de UI e Gerenciamento de Estado

- **Framework:** **Angular 19.2** (standalone components, `src/frontend/`).
- **Primitives & Estilização:** **Tailwind CSS 3.4.17** (`postcss` + `autoprefixer`) e **`@angular/cdk` 19.2.19** (overlays, tooltips, acessibilidade).
- **Reatividade e Estado:** Angular Signals + `RxJS ~7.8.1` organizados por serviços em `src/app/core/` e componentes por domínio em `src/app/features/` (sem Redux/NgRx para evitar over-engineering).
- **Internacionalização (i18n):** **`@jsverse/transloco` 8.4.1** + `@jsverse/transloco-locale` com carregamento por escopo de rota (`provideTranslocoScope` para `auth`, `dashboard`, `campaigns`, `approvals`, `treasury`, `partners`, `design-system`).
- **Regra de Prototipação vs. Produção:** Telas de domínio removem scaffolding de mock (`MockStateService` permanece exclusivamente no Design System Showcase) e ocultam/desabilitam slots futuros de fatias irmãs ainda não integradas à API real.

## 2. Design System (DESIGN.md / COMPONENTS.md)

- **Fonte da Verdade de Tokens:** [DESIGN.md](../../DESIGN.md) v2.0.0 — **Partnership Ledger (Homer Parity)**, calibrado para contraste **WCAG AA**.
- **Paleta & Tipografia:**
  - Primária institucional `#213946` (hover `#2C4B5C`), destaque `#FFBB00` / `#D94E06`, canvas `#F1F3F6`, superfícies `#FFFFFF`, tintas `#34495E` / `#4B5563` / `#5C636A`.
  - Semântica de status (`active`, `info`, `pending`, `danger`) e tiers (`Gold`, `Silver`, `Bronze`).
  - Tipografia `Open Sans` com escala padronizada (`headline-lg/md/sm`, `body-lg/md/sm`, `label-md/sm`).
- **Catálogo Interativo:** Rota dedicada `/design-system` (`DesignSystemShowcaseComponent`) para validação visual de componentes compartilhados (`src/app/shared/`).

## 3. Roteamento, Acessibilidade e Performance

- **Mapa de Rotas (`src/frontend/src/app/app.routes.ts`):**
  - Públicas/convidado (`guestGuard`): `/login`, `/register`.
  - Autenticadas (`authGuard`): `/pending-activation` (usuários `NewUser` aguardando ativação).
  - Workspace (`workspaceGuard` — `Partner` ou `Admin`): `/dashboard`, `/campaigns`, `/campaigns/:id`.
  - Administrativas (`adminGuard` — `Admin`): `/approvals`, `/treasury`, `/partners`.
  - Utilitária: `/design-system`; fallback `**` → `/dashboard`.
- **Entrega Estática (Nginx):** Build de produção (`ng build --configuration production`) servido por `nginx:1.27-alpine` com `try_files $uri $uri/ /index.html` e headers de segurança de borda (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`).
- **Acessibilidade:** Contraste WCAG AA definido no `DESIGN.md` e componentes interativos baseados em `@angular/cdk`.

## 4. Pontos em Aberto

- Nenhum ponto bloqueante aberto; evolução de novos componentes segue o fluxo UI-First (`Refin` → `Prototype` → `Development`) governado pelo `DESIGN.md`.
