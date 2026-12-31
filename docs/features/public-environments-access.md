# Feature: Public Environments Access & Edge Security Hardening

- **Domain:** `public-environments-access`
- **Capability:** `overview`
- **Status:** `Active`
- **Last Synced Story:** `#48`

---

## 1. Purpose & Scope
Provides opt-in, `$0` public HTTPS access to all four isolated PartnerShip Docker environments (`dev`, `staging`, `preprod`, `prod`) using a hybrid **Cloudflare Tunnel** (`cloudflare/cloudflared`) topology, alongside edge security hardening across Docker Compose, Nginx, and the `.NET 8` API.

- **In Scope:** Opt-in `--public` exposure via `scripts/deploy/env_up.py`, zero-account Quick Tunnels (`*.trycloudflare.com`), optional Named Tunnels (`CLOUDFLARE_TUNNEL_TOKEN` + `PUBLIC_URL`), active URL discovery (`env_up.py all urls`), automatic registry image pulls for promoted environments (`staging`, `preprod`, `prod`) with `--no-pull` opt-out, automatic incremental documentation sync of active public URLs to `README.md`, `docs/architecture/08-environments-and-deploy.md`, and remote GitLab `main` (`[skip ci]`), fail-fast production secret checks, `127.0.0.1`-only host port bindings, Nginx edge security headers + `/health/ready` proxy, API `UseForwardedHeaders()`, and native fixed-window rate limiting on public authentication endpoints.
- **Out of Scope / Boundaries:** 24/7 cloud VPS hosting (Oracle Cloud Always Free + Caddy, tracked separately in `#47`), custom domain DNS registration, Cloudflare Access policy provisioning, and multi-region CDN caching.

## 2. Actors & Permissions
| Actor / Role | Allowed Actions | Restrictions / Guardrails |
| :--- | :--- | :--- |
| **Operator / DevOps** | Run `env_up.py <env\|all> [--public] [up\|down\|status\|health\|urls]` | `prod --public` fails fast if `POSTGRES_PASSWORD` or `JWT_SIGNING_KEY` are missing or default/placeholder |
| **External User / QA / Stakeholder** | Access Angular SPA (`/`), public auth endpoints (`/api/v1/auth/login`, `/api/v1/auth/register`), `/healthz`, `/health/ready` over HTTPS | Protected `/api/v1/*` routes require valid JWT Bearer (`401`/`403`); auth endpoints enforce IP rate limiting (`429`); DB (`5433-5436`) and direct API (`8081-8084`) ports are never exposed externally |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Opt-in public HTTPS exposure via Quick Tunnel (default `$0` mode)
- **Given** a local environment (`dev`, `staging`, `preprod`, or `prod` with rotated secrets) has no `CLOUDFLARE_TUNNEL_TOKEN` configured
- **When** the operator runs `python scripts/deploy/env_up.py <env> --public`
- **Then** Docker Compose activates the `tunnel` profile (`cloudflare/cloudflared`) targeting `http://web:8080`, captures the generated `https://*.trycloudflare.com` URL, verifies `200 OK` on `/healthz` (with required security headers) and `/health/ready` over HTTPS, and prints the public URL.

### Behavior 2: Hybrid Named Tunnel activation via `CLOUDFLARE_TUNNEL_TOKEN`
- **Given** `CLOUDFLARE_TUNNEL_TOKEN` (and optionally `PUBLIC_URL`) is configured in `deploy/env/<env>.env` or the process environment
- **When** the operator runs `python scripts/deploy/env_up.py <env> --public`
- **Then** Docker Compose activates the `tunnel-named` profile passing `TUNNEL_TOKEN` via environment variable, and `env_up.py` smoke-tests `PUBLIC_URL` over HTTPS when configured.

### Behavior 3: Active public URL discovery across all environments
- **Given** any subset of `dev`, `staging`, `preprod`, and `prod` is running (local-only, quick-tunnel, or named-tunnel)
- **When** the operator runs `python scripts/deploy/env_up.py all urls`
- **Then** the CLI displays a tabular summary of local web ports, exposure mode, and active public HTTPS URLs for all four environments.

### Behavior 4: Fail-fast secret hygiene guardrail for `prod --public`
- **Given** `deploy/env/prod.env` (or fallback `prod.env.example`) uses default, short, or placeholder `POSTGRES_PASSWORD` or `JWT_SIGNING_KEY` values
- **When** the operator runs `python scripts/deploy/env_up.py prod --public`
- **Then** the command exits with code `2` before invoking Docker and prints actionable remediation steps.

### Behavior 5: Edge security headers, forwarded headers, and auth rate limiting
- **Given** traffic arrives through the HTTPS tunnel and Nginx reverse proxy
- **When** clients request `/`, `/healthz`, `/health/ready`, or send bursts of requests to `POST /api/v1/auth/login` or `POST /api/v1/auth/register`
- **Then** Nginx injects `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`, forwards `X-Forwarded-For` and `X-Forwarded-Proto` to the API, and the API enforces per-IP fixed-window rate limiting returning `429 Too Many Requests` (`application/problem+json`) when exceeded.

### Behavior 6: Automatic public URL documentation sync (local + GitLab `main`)
- **Given** `README.md` and `docs/architecture/08-environments-and-deploy.md` contain `<!-- PUBLIC-URLS:START -->` … `<!-- PUBLIC-URLS:END -->` blocks
- **When** the operator runs `env_up.py <env> --public` (passing HTTPS smoke checks), `env_up.py <env> down`, or `env_up.py <env|all> urls --sync-docs` without `--no-sync-docs`
- **Then** `env_up.py` incrementally merges only the affected environment row(s) (`Online` with URL/mode/UTC timestamp or `Offline`), updates local docs, and publishes a single atomic `[skip ci]` commit to GitLab `main` via `glab api` whenever status/URL/mode changed (falling back to a non-blocking warning if offline).

### Behavior 7: Automatic registry pull for promoted environments
- **Given** an operator starts `staging`, `preprod`, or `prod` via `env_up.py` without `--build` or `--no-pull`
- **When** Docker Compose launches the environment
- **Then** `env_up.py` runs `docker compose pull` automatically before `up -d` so stale locally cached images are never reused.

## 4. Business Rules & Invariants
- **BR-01 (Opt-in Public Exposure):** Running `env_up.py <env>` without `--public` keeps the stack strictly local (`127.0.0.1` only) with no external tunnel container.
- **BR-02 (Loopback-Only Host Bindings):** `docker-compose.yml` binds `postgres`, `api`, and `web` host ports exclusively to `127.0.0.1:` so internal services are unreachable from LAN or host public interfaces.
- **BR-03 (Single Public Entry Point):** All public traffic enters through `web` (Nginx `:8080`), which proxies `/api/` and `/health/ready` to `http://api:8080` over the private `partnership-net` bridge. OpenAPI/Scalar endpoints remain inaccessible from the public edge.
- **BR-04 (Production Secret Rotation):** `prod --public` strictly requires non-default `POSTGRES_PASSWORD` (>= 12 chars) and `JWT_SIGNING_KEY` (>= 32 chars) in gitignored `deploy/env/prod.env`.
- **BR-05 (Configurable Auth Rate Limiting):** Fixed-window rate limiting (`RateLimiting:Enabled`, `RateLimiting:AuthPermitLimit` default `10`, `RateLimiting:AuthWindowSeconds` default `60`) partitions by client IP resolved via `UseForwardedHeaders()` (`ForwardLimit = 2`).

## 5. Interfaces, Data & UI References
- **CLI & Docker Topology:**
  - `scripts/deploy/env_up.py` (`dev|staging|preprod|prod|all`, actions `up|down|status|health|urls`, flag `--public`)
  - `docker-compose.yml` (profiles `tunnel` and `tunnel-named`, `127.0.0.1` port bindings, `PUBLIC_URL` CORS slot)
  - `deploy/env/{dev,staging,preprod,prod}.env.example`
- **Reverse Proxy & API Hardening:**
  - `src/frontend/nginx.conf` (security headers, `$forwarded_proto` map, `/health/ready` proxy)
  - `src/Partnership.Api/Program.cs` (`UseForwardedHeaders`, `AddRateLimiter`, `UseRateLimiter`)
  - `src/Partnership.Api/Endpoints/AuthEndpoints.cs` (`AuthRateLimitPolicy` on `/register` and `/login`)
- **Automated Verification:**
  - `tests/Partnership.UnitTests/SecurityHardeningTests.cs`
  - `scripts/deploy/test_env_up.py`
