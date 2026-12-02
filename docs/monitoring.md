# Monitoring & Observability

> **Parent:** [architecture.md](../architecture.md) · **Related:** [containers-infra.md](./containers-infra.md)

This document defines how **Partnership** exposes health status, structured logs, distributed traces, and metrics using **100% FOSS, vendor-neutral tooling** (no paid APM or Azure Application Insights required).

---

## 1. Three Pillars via OpenTelemetry (Apache-2.0)

`Partnership.Api` is instrumented with the standard **.NET OpenTelemetry SDK**:

| Signal | Instrumentation | Local Viewer (`full` profile) | Free Production / Server Output |
| :--- | :--- | :--- | :--- |
| **Logs** | `ILogger` structured JSON logs + OTLP exporter | `.NET Aspire Dashboard` (`:18888`) | Container `stdout` (captured by Render/Koyeb/Docker logs) |
| **Traces** | ASP.NET Core, `HttpClient`, `Npgsql` (EF Core & Dapper), Messaging | `.NET Aspire Dashboard` (distributed trace waterfall) | OTLP endpoint (optional free tier like Grafana Cloud) or disabled |
| **Metrics** | ASP.NET Core request rate/duration, .NET runtime GC/CPU, custom Partner counters | `.NET Aspire Dashboard` | Prometheus `/metrics` scrape or OTLP |

---

## 2. Local Observability: `.NET Aspire Dashboard` (MIT)

Instead of running a heavy ELK or full Grafana/Tempo/Loki stack locally, the `full` Docker Compose profile includes the standalone **`.NET Aspire Dashboard`** container (`mcr.microsoft.com/dotnet/aspire-dashboard`):

* **Footprint:** ~80 MB RAM, single container, zero configuration.
* **Access:** `http://localhost:18888`
* **Capabilities:** Real-time structured log viewer, end-to-end distributed trace waterfalls (HTTP → EF Core/Dapper → Outbox → RabbitMQ), and live metric charts.

```mermaid
flowchart LR
    API["Partnership.Api<br/>(OpenTelemetry SDK)"] -->|OTLP gRPC :4317| ASPIRE[".NET Aspire Dashboard<br/>http://localhost:18888"]
    API -->|Structured JSON| STDOUT["Container stdout<br/>(Always On — Lite & Cloud)"]
```

---

## 3. Health Checks (Liveness vs. Readiness)

Standard ASP.NET Core Health Checks power Docker healthchecks, CI startup waits, and free-tier PaaS probes:

| Endpoint | Purpose | Checks Executed |
| :--- | :--- | :--- |
| `GET /health/live` | **Liveness** — Is the process alive? | Self-check only (no external I/O; fast `200 OK`) |
| `GET /health/ready` | **Readiness** — Can it serve traffic? | PostgreSQL connectivity (`NpgSql` check) + RabbitMQ check (when `Messaging__Transport=RabbitMQ`) |

---

## 4. Custom Business & Resilience Signals

* **Custom Metrics (`System.Diagnostics.Metrics`):**
  * `partnership.partners.created` (Counter)
  * `partnership.partners.tier_changed` (Counter)
  * `partnership.ai.evaluation.duration` (Histogram, tagged by provider: `Mock` / `Ollama` / `OpenAICompatible`)
* **Resilience Telemetry:** `Polly` retry attempts and circuit-breaker state transitions are emitted as structured warning logs and OpenTelemetry events so transient failures are immediately visible.
* **Correlation IDs:** Every incoming HTTP request gets an `X-Correlation-Id` (or W3C `traceparent`) propagated across logs, responses, and async Outbox/RabbitMQ messages.
