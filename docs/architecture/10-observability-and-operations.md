---
topic: 10-observability-and-operations
status: partial
lastVerified: "2026-12-31"
openQuestions:
  - "ARCH-Q12: Instrumentar OpenTelemetry SDK (logs estruturados JSON, traces ASP.NET Core/Npgsql e métricas customizadas) + .NET Aspire Dashboard no perfil full."
  - "ARCH-Q13: Definir metas operacionais (RPO/RTO), alertas mínimos e runbooks de incidentes caso o sistema evolua de app de referência para uso produtivo contínuo."
---

# 10. Observabilidade e Operações

> **Projeto:** `PartnerShip` | **Status:** `partial` | **ADRs:** [ADR-001](./adr/ADR-001-foss-stack-and-license-policy.md), [ADR-002](./adr/ADR-002-postgres-and-low-ram-containers.md)

## 1. Logs Estruturados, Métricas e Tracing

- **Estado Observado Atual:**
  - **Health Probes Nativos (`Program.cs` & `nginx.conf`):**
    - `GET /health/live` (anônimo, `Predicate = _ => false`, resposta rápida sem I/O externo — usado pelo `HEALTHCHECK` do container `api`).
    - `GET /health/ready` (anônimo, executa `PostgresReadinessHealthCheck` com tag `ready` — validado no boot e via proxy Nginx/Cloudflare Tunnel).
    - `GET /healthz` no Nginx (`web`) retornando `200 Healthy` (usado pelo `HEALTHCHECK` do container `web` e validação pós-túnel em `env_up.py`).
  - **Logs:** Saída padrão (`stdout`) via `ILogger` do ASP.NET Core capturada pelos logs do Docker/PaaS.
- **Arquitetura Alvo Definida (Pendente de Instrumentação em Código):**
  - **OpenTelemetry SDK (Apache-2.0)** cobrindo os 3 pilares sem vendor lock-in:
    - **Logs:** `ILogger` estruturado em JSON + exportador OTLP.
    - **Traces:** Instrumentação automática de ASP.NET Core, `HttpClient`, `Npgsql` (EF Core/Dapper) e mensageria, com propagação de `X-Correlation-Id` / W3C `traceparent`.
    - **Métricas (`System.Diagnostics.Metrics`):** `partnership.partners.created`, `partnership.partners.tier_changed`, `partnership.ai.evaluation.duration` (por provedor `Mock`/`Ollama`/`OpenAICompatible`), além de métricas runtime .NET e eventos de resiliência `Polly`.
  - **Visualizador Local (perfil `full`):** **`.NET Aspire Dashboard`** (`mcr.microsoft.com/dotnet/aspire-dashboard`, MIT, ~80 MB RAM, UI `:18888`, OTLP gRPC `:4317`).

```mermaid
flowchart LR
    API["Partnership.Api<br/>(Alvo: OpenTelemetry SDK)"] -. "OTLP gRPC :4317 (perfil full)" .-> ASPIRE[".NET Aspire Dashboard<br/>http://localhost:18888"]
    API --> STDOUT["Container stdout<br/>(Ativo — Lite & Cloud)"]
    API --> HEALTH["/health/live · /health/ready<br/>(Ativo — Docker & Tunnel Probes)"]
```

## 2. Alertas, Runbooks e Resposta a Incidentes

- **Monitoramento Ativo Atual:** Healthchecks nativos no `docker-compose.yml` (`postgres`, `api`, `web`) e verificação automática de `/healthz` + headers de segurança + `/health/ready` pelo `scripts/deploy/env_up.py`.
- **Alertas & Runbooks:** Não há plataforma de alertas externos (ex.: Grafana Cloud / Uptime Kuma) nem runbooks operacionais formalizados ainda.

## 3. Metas de Disponibilidade (SLA / RPO / RTO)

- **Escopo Atual (Sample-First Pragmatism):** Conforme os princípios definidos em [architecture.md](./architecture.md), alta disponibilidade multi-região e hiperscaling são **não-objetivos explícitos**; cold starts em PaaS gratuito são aceitos.
- **RPO / RTO Formais:** Não definidos (`TBD` caso haja adoção produtiva).

## 4. Pontos em Aberto

- **`ARCH-Q12`:** Adicionar pacotes e configuração do OpenTelemetry SDK + Correlation IDs + métricas customizadas e container `.NET Aspire Dashboard` no perfil `full`.
- **`ARCH-Q13`:** Definir alertas, RPO/RTO e runbooks básicos se o serviço passar a operar sob SLA formal.
