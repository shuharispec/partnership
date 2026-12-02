---
issue: 4
title: Align CI/CD Architecture & Finalize Phase 1 Contracts
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #4 — CI/CD Alignment, Phase 1 REST API Contract & PostgreSQL Schema

> **Issue:** [#4](https://gitlab.com/wladimir_l_com/partnership/-/work_items/4) · **Related:** [architecture.md](../../architecture.md), [ADR-005](../adr/005-gitlab-ci-cd-alignment.md), [app-architecture.md](../app-architecture.md)

---

## 1. CI/CD Alignment Summary

Per [ADR-005](../adr/005-gitlab-ci-cd-alignment.md), **Partnership** standardizes on **GitLab CI (`.gitlab-ci.yml`)** and **GitLab Container Registry** on GitLab Free (`wladimir_l_com/partnership`), replacing earlier GitHub Actions references in `architecture.md` and `docs/management.md`.

---

## 2. Phase 1 REST API Contract (`/api/v1/partners`)

- **Base Path:** `/api/v1/partners`
- **Content-Type:** `application/json`
- **Error Format:** RFC 7807 `ProblemDetails` (`application/problem+json`) via global `IExceptionHandler`
- **OpenAPI Docs:** `/openapi/v1.json` + interactive **Scalar UI** at `/scalar` (MIT)

### Endpoints

| Method | Path | Success Status | Error Statuses | Data Access |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/api/v1/partners` | `201 Created` (`Location` header) | `400`, `409` | EF Core + Npgsql |
| `GET` | `/api/v1/partners` | `200 OK` (`PagedResponse`) | `400` | Dapper (raw SQL) |
| `GET` | `/api/v1/partners/{id}` | `200 OK` | `404` | Dapper (raw SQL) |
| `PUT` | `/api/v1/partners/{id}` | `200 OK` | `400`, `404`, `409` | EF Core + Npgsql |
| `DELETE` | `/api/v1/partners/{id}` | `204 No Content` | `404` | EF Core (soft delete) |
| `GET` | `/health/live` | `200 OK` | `503` | Self-check |
| `GET` | `/health/ready` | `200 OK` | `503` | PostgreSQL connectivity |

### Query Parameters (`GET /api/v1/partners`)

| Parameter | Type | Default | Description |
| :--- | :--- | :---: | :--- |
| `search` | `string?` | `null` | Case-insensitive substring match on `name`, `email`, or `taxId` |
| `tier` | `Bronze\|Silver\|Gold?` | `null` | Filter by partner tier |
| `status` | `Pending\|Active\|Suspended?` | `null` | Filter by partner status |
| `page` | `int` | `1` | 1-based page index (`>= 1`) |
| `pageSize` | `int` | `20` | Items per page (`1..100`) |

### DTO Contracts

```json
// CreatePartnerRequest / UpdatePartnerRequest
{
  "name": "Acme Logistics Ltd.",
  "taxId": "12345678000199",
  "email": "onboarding@acmelogistics.com",
  "tier": "Silver",
  "status": "Active"
}
```

```json
// PartnerResponse
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "name": "Acme Logistics Ltd.",
  "taxId": "12345678000199",
  "email": "onboarding@acmelogistics.com",
  "tier": "Silver",
  "status": "Active",
  "createdAt": "2026-12-02T15:00:00Z",
  "updatedAt": "2026-12-02T15:00:00Z"
}
```

```json
// PagedResponse<PartnerResponse>
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "totalCount": 42,
  "totalPages": 3
}
```

### Standard Error Statuses (`ProblemDetails`)
- **`400 Bad Request`:** Validation errors (`ValidationProblemDetails` with `errors` dictionary) or invalid enum/pagination values.
- **`404 Not Found`:** Partner `id` does not exist or has been soft-deleted (`deleted_at IS NOT NULL`).
- **`409 Conflict`:** Duplicate `taxId` or `email` among active (non-deleted) partners.
- **`500 Internal Server Error`:** Unhandled exception (sanitized message + `traceId` in non-Development environments).

---

## 3. PostgreSQL Schema & Constraints (`partners`)

```sql
CREATE TABLE partners (
    id          UUID PRIMARY KEY,
    name        VARCHAR(200) NOT NULL,
    tax_id      VARCHAR(32)  NOT NULL,
    email       VARCHAR(254) NOT NULL,
    tier        VARCHAR(16)  NOT NULL CHECK (tier IN ('Bronze', 'Silver', 'Gold')),
    status      VARCHAR(16)  NOT NULL CHECK (status IN ('Pending', 'Active', 'Suspended')),
    created_at  TIMESTAMPTZ  NOT NULL,
    updated_at  TIMESTAMPTZ  NOT NULL,
    deleted_at  TIMESTAMPTZ  NULL
);

-- Uniqueness enforced among non-deleted records (supports soft-delete re-onboarding)
CREATE UNIQUE INDEX ux_partners_tax_id_active
    ON partners (tax_id)
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX ux_partners_email_active
    ON partners (LOWER(email))
    WHERE deleted_at IS NULL;

CREATE INDEX ix_partners_status_tier
    ON partners (status, tier)
    WHERE deleted_at IS NULL;
```

### Persistence Rules
1. **Normalization:** `TaxId` strips non-alphanumeric punctuation before storage; `Email` is trimmed and compared case-insensitively.
2. **Soft Delete:** `DELETE /api/v1/partners/{id}` sets `deleted_at = NOW()` and `updated_at = NOW()`. All `GET` / `PUT` / `DELETE` queries filter `deleted_at IS NULL` (via EF Core Global Query Filter and explicit `WHERE deleted_at IS NULL` in Dapper queries).
3. **CancellationToken:** Every EF Core and Dapper call receives the request `CancellationToken` end-to-end.
