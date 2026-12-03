---
issue: 14
title: "Phase 3: Authentication Backend (ASP.NET Core Identity & JWT Bearer)"
needs-prototype: false
status: Ready for DevBacklog
---

# Spec #14 — Authentication Backend (ASP.NET Core Identity & JWT Bearer)

> **Issue:** [#14](https://gitlab.com/wladimir_l_com/partnership/-/work_items/14) · **Related:** [PLAN.md](../../PLAN.md), [app-architecture.md](../app-architecture.md), [ADR-001](../adr/001-foss-stack-and-license-policy.md)

---

## 1. Goal & Scope

Implement self-contained **ASP.NET Core Identity + HS256 JWT Bearer authentication** (100% FOSS `MIT`, zero external tenant required) with `Admin` / `Operator` role-based authorization protecting all Partner API endpoints, CORS configured for the upcoming Angular SPA (`http://localhost:4200`), OpenAPI/Scalar Bearer token support, and opt-in `Development`/`Staging` demo user seeding.

### In Scope
1. **Packages (100% FOSS `MIT`, Centrally Managed in `Directory.Packages.props`):**
   - `Microsoft.AspNetCore.Identity.EntityFrameworkCore` (`8.0.11`, `MIT`) — in `Partnership.Infrastructure`
   - `Microsoft.AspNetCore.Authentication.JwtBearer` (`8.0.11`, `MIT`) — in `Partnership.Api`
   - `System.IdentityModel.Tokens.Jwt` (`8.x` / transitive from `JwtBearer`, `MIT`) — in `Partnership.Infrastructure` for `IJwtTokenGenerator`
2. **Application Layer Auth Ports & DTOs (`Partnership.Application/Auth/`):**
   - `AppRoles`: constants `Admin = "Admin"` and `Operator = "Operator"`.
   - `AuthPolicies`: constants `PartnerReadWrite = "PartnerReadWrite"` (`Admin` or `Operator`) and `PartnerAdmin = "PartnerAdmin"` (`Admin` only).
   - `RegisterRequest`, `LoginRequest`, `AuthResponse(string AccessToken, DateTimeOffset ExpiresAt, string Email, IReadOnlyList<string> Roles)` + FluentValidation validators (`RegisterRequestValidator`, `LoginRequestValidator`).
   - `IAuthService` port (`RegisterAsync`, `LoginAsync`) returning `AuthResult` (or throwing `PartnerConflictException` / returning unauthorized).
   - `IJwtTokenGenerator` port (`GenerateToken(Guid userId, string email, IReadOnlyList<string> roles)`).
3. **Infrastructure Layer Identity, JWT & Seeding (`Partnership.Infrastructure/Auth/` & `Persistence/`):**
   - `ApplicationUser : IdentityUser<Guid>` (extends `IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>` in `PartnershipDbContext`).
   - EF Core Migration `AddIdentityTables` adding standard ASP.NET Core Identity tables (`AspNetRoles`, `AspNetUsers`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens`, `AspNetRoleClaims`).
   - `JwtOptions` (`Issuer`, `Audience`, `SigningKey` min 32 chars, `ExpirationMinutes` default `60`).
   - `JwtTokenGenerator : IJwtTokenGenerator` (HS256 signed JWT with `sub`, `email`, `jti`, and `ClaimTypes.Role` claims).
   - `IdentityAuthService : IAuthService`:
     - `RegisterAsync`: creates `ApplicationUser`, assigns `Operator` role by default, returns signed `AuthResponse` (duplicate email → `409 Conflict`, weak password → `400 ValidationProblemDetails`).
     - `LoginAsync`: validates email + password via `UserManager.CheckPasswordAsync`, returns signed `AuthResponse` or `null` (`401 Unauthorized`).
   - `IdentitySeeder` (`SeedDemoUsersAsync`): creates `Admin` and `Operator` roles; when `Auth:SeedDemoUsers=true` AND environment is `Development` or `Staging` (strictly skipped in `PreProd` and `Production`), seeds `admin@partnership.local` (`Admin`) and `operator@partnership.local` (`Operator`).
4. **API Layer Auth Endpoints, Policies, CORS & OpenAPI (`Partnership.Api/`):**
   - `AuthEndpoints` (`/api/v1/auth`):
     - `POST /api/v1/auth/register` (`AllowAnonymous`) → `201 Created` (`AuthResponse`) | `400` | `409`
     - `POST /api/v1/auth/login` (`AllowAnonymous`) → `200 OK` (`AuthResponse`) | `400` | `401`
     - `GET /api/v1/auth/me` (`RequireAuthorization()`) → `200 OK` (current user `id`, `email`, `roles`)
   - Protect `PartnerEndpoints` (`/api/v1/partners`):
     - `GET`, `POST`, `PUT` → `.RequireAuthorization(AuthPolicies.PartnerReadWrite)` (`Admin` or `Operator`)
     - `DELETE` → `.RequireAuthorization(AuthPolicies.PartnerAdmin)` (`Admin` only)
   - Keep `/health/live` and `/health/ready` anonymous.
   - Configure **JWT Bearer** authentication (`UseAuthentication()` + `UseAuthorization()`) with strict `ValidateIssuer`, `ValidateAudience`, `ValidateLifetime`, `ValidateIssuerSigningKey`, `ClockSkew = TimeSpan.FromSeconds(30)`.
   - Configure **CORS** (`Cors:AllowedOrigins`, defaulting to `http://localhost:4200` in `Development`).
   - Configure **Swagger/OpenAPI** `Bearer` security scheme + security requirement so Scalar/Swagger UI supports JWT testing out of the box.
   - Wire `Jwt__SigningKey`, `Auth__SeedDemoUsers`, and `Cors__AllowedOrigins__0` in `appsettings*.json`, `docker-compose.yml`, and `deploy/env/*.env.example`.
5. **Unit & Integration Tests (`tests/Partnership.UnitTests/Auth/`):**
   - `JwtTokenGeneratorTests`: verifies HS256 signature, issuer, audience, expiry, and `sub`/`email`/`role` claims.
   - `AuthValidatorsTests`: verifies email/password validation rules.
   - `AuthEndpointsTests`: verifies `register` (`201`, `400`, `409`), `login` (`200`, `401`), and `/auth/me`.
   - `AuthIntegrationTests` (`WebApplicationFactory<Program>`): verifies unauthenticated `GET /api/v1/partners` returns `401 Unauthorized`, valid `Operator` JWT grants access to `GET`/`POST`/`PUT` and gets `403 Forbidden` on `DELETE`, and valid `Admin` JWT grants access to `DELETE` (with mocked repositories, zero external DB required).

---

## 2. Acceptance Criteria & Verification Plan

| # | Criterion | Verification Command / Check |
| :-: | :--- | :--- |
| 1 | Unauthenticated requests to `/api/v1/partners` return `401` | `AuthIntegrationTests` passes |
| 2 | `Operator` JWT accesses Partner CRUD; `DELETE` requires `Admin` (`403` for `Operator`) | `AuthIntegrationTests` passes |
| 3 | `/api/v1/auth/register` and `/api/v1/auth/login` issue valid signed HS256 JWTs | `JwtTokenGeneratorTests` & `AuthEndpointsTests` pass |
| 4 | OpenAPI spec includes Bearer security scheme | `SwaggerGen` configured with `SecuritySchemeType.Http` (`bearer`) |
| 5 | Release build (`0` warnings/errors), CI `dotnet:test`, and ADR-001 compliance pass | `dotnet build -c Release`, CI `dotnet:test`, `check_compliance.py` |

---

## 3. Handoff Readiness

- **Needs Prototype?** `false` (Backend Auth/Security API; no UI).
- **Next Stage on Approval:** Commit & merge `refin/14-identity-jwt-auth` → `main`, then implement on `feature/14-identity-jwt-auth`.
