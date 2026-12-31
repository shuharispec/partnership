---
topic: 08-environments-and-deploy
status: accepted
lastVerified: "2026-12-31"
openQuestions: []
---

# 08. Ambientes e Topologia de Deploy

> **Projeto:** `PartnerShip` | **Status:** `accepted` | **ADRs:** [ADR-004](./adr/ADR-004-environments-and-promotion-strategy.md), [ADR-005](./adr/ADR-005-gitlab-ci-cd-alignment.md)

## 1. Matriz de Ambientes (Local / Dev / Staging / PreProd / Prod)

```mermaid
flowchart LR
    LOC["Local<br/>feature/* (cortada de main)<br/>Kanban: Development"] --> DEV["Dev<br/>branch dev (deploy:dev)<br/>Kanban: QABacklog -> QA -> Done"]
    DEV --> STG["Staging<br/>branch main (deploy:staging)<br/>Kanban: StagingBacklog -> StagingValidated"]
    STG --> PRE["PreProd<br/>tag vX.Y.Z-rc.N ou hotfix/*<br/>Kanban: PreProdBacklog -> PreProdValidated"]
    PRE --> PRD["Prod<br/>tag vX.Y.Z (deploy:prod)<br/>Kanban: Closed"]
```

| Ambiente | Projeto Compose | `ASPNETCORE_ENVIRONMENT` | Portas (`Web` / `API` / `PG`) | Banco PostgreSQL | Tag no Registry | OpenAPI / Scalar | Auto-Migrate | Demo Seed | Gatilho Git / CI |
| :--- | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **`Local`** | padrão (`partnership`) | `Development` | `4200` ou `4201` / `8080` / `5432` | `partnership` | `:local` | Sim | `true` | Opcional | Workspace local (`feature/*`) |
| **`Dev`** | `partnership-dev` | `Development` | `4201` / `8081` / `5433` | `partnership_dev` | `:dev` | Sim | `true` | `true` | Push/merge em `dev` (`deploy:dev`) |
| **`Staging`** | `partnership-staging` | `Staging` | `4202` / `8082` / `5434` | `partnership_staging` | `:staging` | Sim | `true` | Opcional | Merge seletivo em `main` (`deploy:staging`) |
| **`PreProd`** | `partnership-preprod` | `PreProd` | `4203` / `8083` / `5435` | `partnership_preprod` | `:preprod`, `:vX.Y.Z-rc.N` | **Não** | `true` | **Não** | Tag `vX.Y.Z-rc.N` ou manual `hotfix/*` |
| **`Prod`** | `partnership-prod` | `Production` | `4204` / `8084` / `5436` | `partnership_prod` | `:prod`, `:vX.Y.Z`, `:latest` | **Não** | **`false`** | **Não** | Tag final `vX.Y.Z` (`deploy:prod`) |

## 2. Estratégia de Promoção e Rollback

- **Feature-Branch Promotion (`dev` + `main = Staging`):**
  1. Desenvolvimento nasce em `feature|fix|chore/<id>-<slug>` a partir de **`main` limpo** (nunca de `dev`).
  2. Ao finalizar desenvolvimento, a branch é integrada em **`dev`** (`deploy:dev` → `QABacklog`), mantendo `feature/<id>-*` viva para que QA valide no ambiente `Dev` (`QA` → `Done`).
  3. Apenas branches aprovadas (`Done`) são promovidas seletivamente para **`main`** (`deploy:staging` → `StagingBacklog`), deletadas após o merge e sincronizadas `main → dev`.
  4. **Build-Once, Promote-Everywhere:** O job `docker:publish` publica imagens imutáveis (`$CI_REGISTRY_IMAGE/api:sha-<short-sha>` e `.../web:sha-<short-sha>`). Os jobs `deploy:dev`, `deploy:staging`, `deploy:preprod` e `deploy:prod` apenas retagueiam o mesmo manifesto OCI com `docker buildx imagetools create` (zero rebuilds).
  5. **Hotfix Emergencial de Produção:** `hotfix/<id>-*` sai da última tag `vX.Y.Z`, segue fast-lane para `PreProd` (`vX.Y.(Z+1)-rc.1`) → `Prod` (`vX.Y.(Z+1)`) com **back-merge obrigatório em `main` e `dev`**.
- **Rollback:** Como toda tag SemVer (`:vX.Y.Z`) e commit (`:sha-<commit>`) permanece imutável no GitLab Container Registry, rollback consiste em retaguear/apontar o ambiente para a tag anterior validada (e reverter/evitar migrações destrutivas no banco, onde `Prod` exige `Auto-Migrate=false`).
- **Orquestração Local / Túnel Público (`scripts/deploy/env_up.py`):**
  - `python scripts/deploy/env_up.py <dev|staging|preprod|prod> [--build] [--public]`
  - `python scripts/deploy/env_up.py all urls` / `status` / `down`
  - URLs públicas HTTPS ativas são sincronizadas automaticamente abaixo e em `README.md`.

<!-- PUBLIC-URLS:START -->
## 🌐 Ambientes Públicos (HTTPS)

> Atualizado automaticamente por `scripts/deploy/env_up.py` (`--public` / `down`).

| Ambiente | Status | URL Pública (HTTPS) | Modo | Atualizado em (UTC) |
| :--- | :---: | :--- | :---: | :---: |
| `dev` | Online | [https://ireland-hats-cycle-pdt.trycloudflare.com](https://ireland-hats-cycle-pdt.trycloudflare.com) | Quick Tunnel | `2026-12-14 19:43 UTC` |
| `staging` | Online | [https://listprice-quiz-logs-electro.trycloudflare.com](https://listprice-quiz-logs-electro.trycloudflare.com) | Quick Tunnel | `2026-12-14 20:55 UTC` |
| `preprod` | Offline | `-` | - | `-` |
| `prod` | Offline | `-` | - | `-` |
<!-- PUBLIC-URLS:END -->

## 3. Variáveis de Ambiente (Apenas Nomes — Nunca Segredos)

Configuradas via `.env` (local), `deploy/env/<env>.env` (por ambiente, gitignored; modelos em `deploy/env/*.env.example`) e variáveis mascaradas do GitLab CI:

| Categoria | Nomes das Variáveis |
| :--- | :--- |
| **Runtime & Imagens** | `ASPNETCORE_ENVIRONMENT`, `API_IMAGE`, `API_PORT`, `WEB_IMAGE`, `WEB_PORT` |
| **Banco de Dados** | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT`, `ConnectionStrings__Default`, `DATABASE_APPLY_MIGRATIONS` (`Database__ApplyMigrationsOnStartup`) |
| **Autenticação & Seed** | `JWT_SIGNING_KEY` (`Jwt__SigningKey`), `AUTH_SEED_DEMO_USERS` (`Auth__SeedDemoUsers`), `AUTH_DEMO_ADMIN_PASSWORD`, `AUTH_DEMO_PARTNER_PASSWORD`, `AUTH_DEMO_OPERATOR_PASSWORD` |
| **Segurança & Rede** | `CORS_ALLOWED_ORIGIN` (`Cors__AllowedOrigins__*`), `RATE_LIMITING_ENABLED`, `RATE_LIMITING_AUTH_PERMIT_LIMIT`, `RATE_LIMITING_AUTH_WINDOW_SECONDS`, `PUBLIC_URL`, `CLOUDFLARE_TUNNEL_TOKEN` |
| **Mensageria, IA & Telemetria** | `MESSAGING_TRANSPORT` (`Messaging__Transport`), `AI_PROVIDER` (`AI__Provider`), `OTEL_EXPORTER_OTLP_ENDPOINT` |
| **CI/CD & Kanban** | `CI_API_V4_URL`, `CI_PROJECT_ID`, `CI_REGISTRY`, `CI_REGISTRY_IMAGE`, `CI_REGISTRY_USER`, `CI_REGISTRY_PASSWORD`, `NUGET_PACKAGES`, `GITLAB_PROJECT_ID`, `GITLAB_TOKEN`, `KANBAN_BOT_TOKEN`, `PLAYWRIGHT_BASE_URL` |

## 4. Pontos em Aberto

- Nenhum ponto bloqueante aberto; os quatro ambientes e o script `env_up.py` estão operacionais.
