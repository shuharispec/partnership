# Lean Inception — PartnerShip (Portfolio MVP)

## 1. Visão do Produto

Uma plataforma enxuta de gestão de **Partnership** projetada como **MVP de Portfólio** para demonstrar, de ponta a ponta (E2E), todas as tecnologias e processos do ecossistema **PartnerShip + ShuhariSpec** (Refinamento Dual-Track, Design System, Arquitetura Frontend/Backend, Testes E2E com Playwright e Pipeline Kanban).

* **Objetivo do MVP**: Cobrir o ciclo central de uma campanha de partnership (**Criar Campanha → Aderir → Aprovar → Atualizar Cap Table**) com o mínimo de telas possível (4 views), priorizando qualidade técnica, regras de negócio claras e rastreabilidade E2E.

---

## 2. Personas

Para manter o escopo enxuto, consolidamos as responsabilidades em **2 personas**:

### 👩‍🏫 Gestor de Partnership (Admin / Comitê)
* **Objetivo**: Estruturar campanhas de adesão, aprovar solicitações de sócios e acompanhar a distribuição societária.
* **Interações**: Cria campanhas, define regras básicas (cotas, valor unitário, vesting/lock-up), aprova ou rejeita adesões e monitora o Cap Table.

### 🧑‍💼 Sócio (Eletivo / Ativo)
* **Objetivo**: Visualizar oportunidades abertas, simular a aquisição de cotas e acompanhar suas solicitações e participação.
* **Interações**: Acessa campanhas ativas, simula compra de cotas, envia solicitação de adesão e consulta sua posição no Cap Table.

---

## 3. Matriz de Responsabilidades (RACI)

| Fluxo / Atividade | Sócio | Gestor de Partnership |
| :--- | :---: | :---: |
| Visualizar Dashboard / Cap Table | **I** | **R/A** |
| Criar e publicar campanha | — | **R/A** |
| Visualizar campanhas ativas | **R** | **I** |
| Simular e solicitar adesão | **R** | **I** |
| Aprovar / Rejeitar solicitação | — | **R/A** |
| Atualizar Cap Table (automático) | **I** | **A** |

**Legenda:** **R** = Responsável pela execução | **A** = Aprovador | **I** = Informado

---

## 4. Jornadas e Views do MVP (4 Views)

### View 1: `Dashboard / Cap Table`
* **Persona**: Gestor e Sócio
* **Objetivo**: Visão consolidada da composição societária e indicadores principais.
* **Funcionalidades**:
  * KPIs principais (Total de Cotas Autorizadas, Em Tesouraria, Distribuídas).
  * Gráfico de distribuição societária atual.
  * Tabela de acionistas/sócios com quantidade de cotas e percentual.

### View 2: `Campanhas`
* **Persona**: Gestor (cria) e Sócio (visualiza)
* **Objetivo**: Centralizar as campanhas de adesão abertas e em rascunho.
* **Funcionalidades**:
  * Listagem de campanhas com filtro por status (`Rascunho`, `Ativa`, `Encerrada`).
  * Criação/edição simplificada de campanha (Nome, Período, Quantidade de Cotas, Valor Unitário, Regra de Vesting/Lock-up) e publicação para `Ativa`.

### View 3: `Detalhe da Campanha & Adesão`
* **Persona**: Sócio
* **Objetivo**: Permitir que o sócio analise as condições e solicite adesão.
* **Funcionalidades**:
  * Exibição das regras da campanha (valor, vesting, lock-up, saldo disponível).
  * Simulador interativo de compra (quantidade de cotas → valor total e % estimado).
  * Envio da solicitação de adesão (status inicial: `Pendente`).

### View 4: `Fila de Aprovações`
* **Persona**: Gestor
* **Objetivo**: Avaliar solicitações de adesão e efetivar a transferência de cotas.
* **Funcionalidades**:
  * Lista de solicitações pendentes com dados do sócio, campanha e quantidade solicitada.
  * Ação de **Aprovar** (atualiza o saldo da campanha e reflete automaticamente no Cap Table) ou **Rejeitar** (com justificativa).

---

## 5. Fora de Escopo (Out of Scope)

Para evitar volume excessivo de telas e manter o foco no portfólio E2E, **não** fazem parte deste MVP:
* Mercado Secundário (compra e venda direta entre sócios).
* Recompra de cotas pela tesouraria.
* Conciliação bancária, integração com ERP ou emissão automatizada de minutas/contratos.
* Gestão avançada de usuários e múltiplos papéis granulares (autenticação/seleção de perfil simplificada).

---

## 6. Glossário Essencial

* **Cap Table**: Tabela que representa a distribuição de participação societária entre os sócios e a tesouraria.
* **Vesting**: Mecanismo de aquisição progressiva do direito às cotas ao longo do tempo.
* **Carência (Cliff)**: Período mínimo de permanência antes que o sócio comece a adquirir direito pelo vesting.
* **Lock-Up**: Período de restrição em que o sócio não pode vender nem transferir suas cotas.
