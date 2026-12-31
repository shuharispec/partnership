---
topic: 05-security-iam-and-compliance
status: partial
lastVerified: "2026-12-31"
openQuestions:
  - "ARCH-Q6: Definir política explícita de Content-Security-Policy (CSP) no Nginx para a SPA Angular."
  - "ARCH-Q7: Formalizar requisitos de LGPD/GDPR (fluxo de exclusão/anonimização de dados de Person/Partner e prazo de retenção)."
---

# 05. Segurança, IAM e Conformidade

> **Projeto:** `PartnerShip` | **Status:** `partial` | **ADRs:** [ADR-001](./adr/ADR-001-foss-stack-and-license-policy.md)

## 1. Autenticação e Provedor de Identidade

- **Provedor Autocontido:** **ASP.NET Core Identity + JWT Bearer** (MIT) integrado ao PostgreSQL (`partnership_users` vinculada 1:1 a `Person`), sem dependência de tenant pago (Entra ID / Auth0).
- **Validação de Token (`Program.cs`):** Valida `Issuer`, `Audience`, `IssuerSigningKey` (HMAC simétrico a partir de `Jwt:SigningKey` validado na inicialização via `jwtOptions.Validate()`), `Lifetime` e `ClockSkew = 30s`.
- **Proteção contra Força Bruta:** Rate limiting nativo ASP.NET Core (`FixedWindowRateLimiter` particionado por IP) nos endpoints públicos de autenticação (`/api/v1/auth/*`), configurável via `RateLimiting:Enabled` (padrão `true`), `AuthPermitLimit` (padrão `10`) e `AuthWindowSeconds` (padrão `60`), retornando `429 Too Many Requests` em RFC 7807 `ProblemDetails`.
- **Seed de Usuários Demo:** Permitido **somente** em `Development` e `Staging` quando `Auth:SeedDemoUsers=true`; bloqueado por código em `PreProd` e `Production`.

## 2. Autorização e RBAC / ABAC

- **Papéis (`AppRoles`):**
  - `Admin`: gestão completa (aprovação de adesões, tesouraria/lotes, parceiros, promoção de administradores).
  - `Partner`: acesso ao workspace (`dashboard`, `campaigns`, `cap-table`, submissão de adesões).
  - `NewUser`: usuário recém-registrado direcionado para `/pending-activation` até vínculo/ativação.
- **Políticas Backend (`AuthPolicies`):**
  - `Authenticated`: qualquer usuário autenticado.
  - `PartnerOrAdmin`: exige papel `Admin` ou `Partner`.
  - `AdminOnly`: exige papel `Admin`.
- **Guards Frontend:** `guestGuard`, `authGuard`, `workspaceGuard`, `adminGuard` em `src/app/core/guards/auth.guard.ts`.
- **CORS e Headers de Borda:**
  - CORS restrito a lista configurável `Cors:AllowedOrigins` (removendo entradas vazias).
  - Nginx (`src/frontend/nginx.conf`) remove `server_tokens` e injeta `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` e `Strict-Transport-Security`.
  - Portas de host do Docker Compose ligam estritamente em `127.0.0.1` (nunca expostas diretamente na LAN).
- **Hardening de Containers:** Containers executam com usuário não-root (`USER $APP_UID` na API; imagens Alpine mínimas).

## 3. Gestão de Segredos e Privacidade (LGPD / GDPR)

- **Segredos Locais e por Ambiente:** `.env`, `.env.local`, `.env.*.local`, `deploy/env/*.env` e `appsettings.Local.json` são ignorados no `.gitignore`; apenas arquivos `.example` sem segredos reais são versionados.
- **Segredos de CI/CD:** Variáveis sensíveis (como `KANBAN_BOT_TOKEN`) ficam exclusivamente em **GitLab → Settings → CI/CD → Variables** (mascaradas). O CI core roda com zero segredos obrigatórios.
- **Auditoria de Vulnerabilidades:** O job `dotnet:build` + `dotnet:compliance` (`scripts/ci/check_compliance.py`) audita pacotes NuGet vulneráveis (`--vulnerable --include-transitive`) e conformidade de licenças em toda pipeline.
- **Privacidade / LGPD:** Entidades `Person` e `Partner` armazenam dados pessoais (`Email`, `TaxId`, nome). Fluxos formais de consentimento, anonimização/esquecimento e retenção ainda não estão especificados.

## 4. Pontos em Aberto

- **`ARCH-Q6`:** Avaliar e adicionar header `Content-Security-Policy` (CSP) no `src/frontend/nginx.conf` compatível com Angular 19.
- **`ARCH-Q7`:** Definir política de retenção, mascaramento em logs e fluxo de exclusão/anonimização (LGPD) para `Person`/`Partner`.
