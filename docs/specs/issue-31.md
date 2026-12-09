# Refinement Spec — Issue #31: Fila de Aprovações & Suíte E2E Completa

- **Issue:** `#31` (`wladimir_l_com/partnership#31`)
- **Branch:** `refin/31-approval-queue-e2e`
- **needs-prototype:** `true`
- **Target Living Feature Specs (consolidar no `/dev finish` via `/refin sync 31`):**
  - **New:** `docs/features/campaigns/approval-queue.md`
  - **Update:** `docs/features/campaigns/_index.md`, `docs/features/campaigns/adhesion-simulator.md`, `docs/features/cap-table.md`
- **Out of Scope:** Conciliação bancária, emissão de minutas/contratos, notificações por e-mail e aprovação parcial de cotas.

---

## 1. Decisões de MVP Adotadas (Assumidas no `/refin plan`)

| Tópico | Decisão Adotada |
| :--- | :--- |
| **Concorrência de saldo** | Se `requestedQuotas > campaign.remainingQuotas` no momento da aprovação, a API retorna `422 Unprocessable Entity` (`campaign.insufficient_quotas`) e mantém a solicitação em `Pending` para decisão manual (ex.: rejeição) do `Admin`. |
| **Campanha encerrada (`Closed`)** | **Aprovar** retorna `422` (`campaign.not_active`). **Rejeitar** continua permitido para limpar pendências remanescentes de campanhas encerradas. |
| **Sócio sem linha no Cap Table** | Ao aprovar adesão de um `Partner` sem `CapTableEntry` prévio, cria automaticamente uma linha com `CapTablePartnerType.Ativo` e `Quotas = requestedQuotas`. Se já existir, chama `CapTableEntry.AddQuotas(requestedQuotas, utcNow)`. |
| **Reenvio após Rejeição** | Como `BR-03` bloqueia apenas duplicidade de `Pending`, um sócio com solicitação `Rejected` pode submeter nova adesão na mesma campanha enquanto ela estiver `Active`. |
| **Visibilidade para o `Partner`** | `/campaigns/:id` continua exibindo o banner da solicitação `Pending`; se não houver `Pending` mas houver última solicitação `Rejected` ou `Approved` do sócio na campanha, exibe alerta informativo opcional (rejeição mostra a justificativa). *(Mantém compatibilidade retroativa com `CampaignDetailDto`.)* |
| **Auditoria** | Para manter o MVP enxuto sem migration extra, usa `updated_at` como timestamp da decisão e `rejection_reason` na rejeição. *(Sem campos `reviewed_by` nesta slice.)* |
| **Granularidade** | Mantido em uma única issue `#31` (`Fila de Aprovações` + `Suíte E2E Completa`), passando por `ProtBacklog` → `Prototype` antes de `DevBacklog`. |

---

## 2. Delta sobre o Comportamento Atual

- **Added:**
  - Métodos de domínio `AdhesionRequest.Approve(DateTimeOffset utcNow)` e `AdhesionRequest.Reject(string? reason, DateTimeOffset utcNow)`.
  - Endpoints `AdminOnly` para listar solicitações de adesão (`GET /api/v1/adhesions`), aprovar (`POST /api/v1/adhesions/{id}/approve`) e rejeitar (`POST /api/v1/adhesions/{id}/reject`).
  - Transação atômica na aprovação: `AdhesionRequest.Approve` + `Campaign.ReserveQuotas` + upsert em `CapTableEntry` (`AddQuotas` ou `Create`).
  - Nova tela `/approvals` (`ApprovalsComponent`, protegida por `adminGuard`) + item **Approvals** na sidebar (visível apenas para `Admin`).
  - Suíte E2E Playwright ponta a ponta cobrindo `Criar/Publicar Campanha -> Simular/Solicitar Adesão -> Aprovar/Rejeitar na Fila -> Validar Saldo da Campanha e Cap Table`.
- **Modified:**
  - `docs/features/campaigns/_index.md` e `docs/features/cap-table.md` passam a refletir a liquidação de cotas via aprovação de adesões.
- **Removed:**
  - Nenhum comportamento existente removido.

---

## 3. Regras de Negócio & Invariantes

- **BR-01 (Acesso Restrito):** Apenas usuários com role `Admin` (`AdminOnly` / `adminGuard`) podem listar a fila global, aprovar ou rejeitar solicitações. `Partner` e `NewUser` recebem `403 Forbidden` na API e são redirecionados pelo `adminGuard` na UI.
- **BR-02 (Transição Única de Estado):** Somente solicitações com `Status == Pending` podem ser aprovadas ou rejeitadas. Tentativas sobre `Approved` ou `Rejected` retornam `422 Unprocessable Entity` (`adhesion.not_pending`).
- **BR-03 (Atomicidade da Aprovação):** Aprovar uma solicitação executa em uma única transação de banco:
  1. Valida `adhesion.Status == Pending`, `campaign.Status == Active` e `adhesion.RequestedQuotas <= campaign.RemainingQuotas`.
  2. Executa `campaign.ReserveQuotas(adhesion.RequestedQuotas, utcNow)` (reduz `remainingQuotas`).
  3. Atualiza `CapTableEntry` do `partnerId` (`AddQuotas` se existir; caso contrário `CapTableEntry.Create(partnerId, CapTablePartnerType.Ativo, requestedQuotas, utcNow)`).
  4. Executa `adhesion.Approve(utcNow)`.
  5. Em qualquer falha (ex.: saldo insuficiente), nenhuma das 3 entidades é alterada (rollback completo).
- **BR-04 (Justificativa Obrigatória na Rejeição):** Rejeitar exige `reason` não vazio após `Trim()`, com mínimo de `3` e máximo de `500` caracteres (`AdhesionRequest.MaxRejectionReasonLength`). Rejeição **não** altera `campaign.remainingQuotas` nem `CapTableEntry`.
- **BR-05 (UI-First & Remoção de Mocks):** A tela `/approvals` deve ser prototipada primeiro em `Prototype` com dados mockados e estados visuais (Empty, Pending, Approve confirm, Reject modal, Error); antes de mover para `QABacklog`, todo scaffolding de mock deve ser removido da tela (mantendo apenas chamadas reais à API).

---

## 4. Contratos de API REST (`AdminOnly`)

Novo grupo de endpoints: `src/Partnership.Api/Endpoints/AdhesionEndpoints.cs` (`/api/v1/adhesions`, tag `Approvals`).

### 4.1 `GET /api/v1/adhesions`
- **Auth:** `AdminOnly`
- **Query Params (opcionais):**
  - `status`: `Pending` | `Approved` | `Rejected` | `All` (default: `Pending` quando omitido na UI; se `All` ou vazio, retorna todos)
  - `campaignId`: `Guid` (filtra por campanha)
  - `search`: `string` (busca case-insensitive em `partnerName` ou `campaignName`)
- **Response `200 OK` (`AdhesionQueueSummaryDto`):**
```json
{
  "pendingCount": 3,
  "approvedCount": 5,
  "rejectedCount": 1,
  "pendingQuotas": 4500,
  "pendingAmount": 675000.00,
  "items": [
    {
      "id": "uuid",
      "campaignId": "uuid",
      "campaignName": "Campanha Partnership 2026",
      "campaignStatus": "Active",
      "campaignRemainingQuotas": 10000,
      "partnerId": "uuid",
      "partnerName": "Ana Silva",
      "requestedQuotas": 1500,
      "unitPrice": 150.00,
      "totalAmount": 225000.00,
      "status": "Pending",
      "rejectionReason": null,
      "createdAt": "2026-12-08T14:00:00Z",
      "updatedAt": "2026-12-08T14:00:00Z"
    }
  ]
}
```
- **Ordenação padrão:** `Pending` primeiro (mais antigos primeiro — FIFO), seguido por `UpdatedAt DESC` para histórico.

### 4.2 `POST /api/v1/adhesions/{id:guid}/approve`
- **Auth:** `AdminOnly`
- **Request Body:** vazio
- **Responses:**
  - `200 OK` (`AdhesionQueueItemDto` atualizado com `status: "Approved"` e `campaignRemainingQuotas` atualizado)
  - `401 Unauthorized` / `403 Forbidden`
  - `404 Not Found` (solicitação inexistente)
  - `422 Unprocessable Entity` (`ProblemDetails`: `adhesion.not_pending`, `campaign.not_active`, `campaign.insufficient_quotas`)

### 4.3 `POST /api/v1/adhesions/{id:guid}/reject`
- **Auth:** `AdminOnly`
- **Request Body:**
```json
{
  "reason": "Documentação cadastral pendente de atualização junto ao jurídico."
}
```
- **Validation (FluentValidation):** `reason` obrigatório, `Trim().Length` entre `3` e `500`.
- **Responses:**
  - `200 OK` (`AdhesionQueueItemDto` atualizado com `status: "Rejected"` e `rejectionReason` preenchido)
  - `400 Bad Request` (`ValidationProblem` — justificativa ausente/inválida)
  - `401 Unauthorized` / `403 Forbidden`
  - `404 Not Found`
  - `422 Unprocessable Entity` (`ProblemDetails`: `adhesion.not_pending`)

---

## 5. Contrato de UI & Protótipo (`/approvals`)

- **Rota:** `/approvals` (`canActivate: [adminGuard]`).
- **Navegação:** Novo link **Approvals** na sidebar (`app.component.ts`), dentro do bloco `@if (auth.isAdmin())`, posicionado logo abaixo de `Campaigns`.
- **Design System (`DESIGN.md` / `src/frontend/COMPONENTS.md`):**
  - **KPIs no topo (`ui-stat-card`):** `Pending Approvals` (contagem), `Pending Quotas` (volume), `Pending Investment` (valor total em BRL), `Approved` (total aprovado).
  - **Barra de filtros (`ui-card` + `ui-input` + `ui-select`):** Filtro de status (`Pending` padrão, `Approved`, `Rejected`, `All`), filtro por campanha e busca por sócio/campanha.
  - **Tabela principal (`ui-table`):** Colunas: `Partner`, `Campaign`, `Requested Quotas`, `Total Amount`, `Status` (`ui-badge`: warning=`Pending`, success=`Approved`, danger=`Rejected`), `Submitted At`, `Actions`.
  - **Ação Aprovar:** Botão primário `Approve` → abre confirmação via `UiConfirmService` exibindo sócio, campanha, cotas e impacto no Cap Table → chama `POST /api/v1/adhesions/{id}/approve` → exibe `UiToastService.success(...)` e recarrega a fila.
  - **Ação Rejeitar:** Botão destrutivo/secundário `Reject` → abre `ui-modal` com textarea obrigatório de justificativa (`3..500` chars) → chama `POST /api/v1/adhesions/{id}/reject` → exibe `UiToastService.success(...)` e recarrega a fila.
  - **Indicação visual de saldo insuficiente:** Se `status === 'Pending'` e `requestedQuotas > campaignRemainingQuotas`, exibir `ui-badge` / alerta inline indicando saldo insuficiente (e tratar erro `422` com `UiToastService.error(...)`).
  - **Estados vazios e erro:** Empty state amigável quando não há pendências + `ui-alert` em erro de carregamento.

---

## 6. Cenários BDD (Gherkin) & Suíte E2E Playwright

### Cenários Principais
1. **Aprovação de adesão pendente (Happy Path):**
   - **Dado que** existe uma campanha `Active` com saldo de `10.000` cotas e uma solicitação de adesão `Pending` de `1.000` cotas de um sócio
   - **Quando** o `Admin` aprova a solicitação em `/approvals` e confirma a ação
   - **Então** o status da solicitação muda para `Approved`
   - **E** o `remainingQuotas` da campanha passa para `9.000`
   - **E** o Cap Table (`/dashboard`) reflete `+1.000` cotas para o sócio e `-1.000` em tesouraria.
2. **Rejeição de adesão exige justificativa e não altera Cap Table:**
   - **Dado que** existe uma solicitação `Pending` na Fila de Aprovações
   - **Quando** o `Admin` tenta rejeitar sem justificativa
   - **Então** o envio é bloqueado com mensagem de validação (`400 Bad Request` na API)
   - **Quando** o `Admin` informa uma justificativa válida e confirma
   - **Então** o status muda para `Rejected` com a justificativa salva
   - **E** o saldo da campanha e o Cap Table permanecem inalterados.
3. **Saldo insuficiente na campanha ao aprovar (Concorrência):**
   - **Dado que** uma solicitação `Pending` pede `6.000` cotas mas a campanha possui apenas `4.000` cotas restantes
   - **Quando** o `Admin` tenta aprovar a solicitação
   - **Então** a API retorna `422 Unprocessable Entity`
   - **E** a solicitação permanece `Pending`, sem alterar saldo da campanha nem Cap Table.
4. **Restrição de acesso (`Partner` não acessa Fila de Aprovações):**
   - **Dado que** um usuário autenticado apenas como `Partner` acessa `/approvals` ou chama `GET /api/v1/adhesions`
   - **Então** a UI redireciona para `/dashboard` e a API retorna `403 Forbidden`.

### Suíte E2E Completa (`src/frontend/e2e/mvp-full-flow.spec.ts`)
- **Fluxo ponta a ponta (`Campanha -> Adesão -> Aprovação -> Cap Table`):**
  1. `Admin` autentica, cria nova campanha em `Draft` e publica para `Active`.
  2. `Partner` autentica, acessa `/campaigns/:id`, simula cotas e submete solicitação de adesão (`Pending`).
  3. `Admin` acessa `/approvals`, verifica a solicitação na fila, aprova e confirma.
  4. `Admin` navega para `/dashboard` e `/campaigns` e valida o incremento no **Cap Table** do sócio e a redução de `remainingQuotas` da campanha.
- **Fluxo de rejeição E2E:**
  1. `Partner` submete nova adesão em campanha `Active`.
  2. `Admin` rejeita em `/approvals` informando justificativa e verifica que o status muda para `Rejected` sem alterar o Cap Table.

---

## 7. Checklist de Execução (Próximas Etapas)

1. **`/refin check` + `/refin finish 31`:** Validar INVEST/BDD, atualizar issue `#31` no GitLab, abrir MR `refin/31-approval-queue-e2e` → `main` (`Refs #31`) e mover para `ProtBacklog`.
2. **`Prototype` (`proto/31-approval-queue`):** Prototipar `/approvals` com mocks usando componentes do Design System e validar UX.
3. **`Development` (`feature/31-approval-queue-e2e`):** Implementar domínio, CQRS, endpoints, integração Angular real (removendo mocks), testes unitários/integração (.NET + Vitest), suíte E2E Playwright e rodar `/refin sync 31` para consolidar `docs/features/` e remover este arquivo transitório.
