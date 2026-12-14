# Feature: Frontend i18n & Locale Formatting (pt-BR / en)

- **Domain:** `i18n-localization`
- **Capability:** `overview`
- **Status:** `Active`
- **Last Synced Story:** `#46`

---

## 1. Purpose & Scope
Provides runtime internationalization (`pt-BR` default + `en` switcher) and locale-aware BRL currency, number, and date formatting across the PartnerShip Angular 19 SPA, paired with canonical backend error-code translation (domain codes + additive 400 validation `errorCodes`).

- **In Scope:** `@jsverse/transloco` + `@jsverse/transloco-locale` setup, `provideAppInitializer` global catalog preload, lazy per-feature scopes (`auth`, `dashboard`, `campaigns`, `approvals`, `treasury`, `partners`, `design-system`), compact `PT | EN` switcher in the shell top bar and auth screens, `localStorage` persistence (`partnership.lang`), `<html lang>` sync, `LocaleFormatService` (BRL currency, integers, dates), `ApiErrorTranslatorService` + additive backend `errorCodes` extension on `ValidationProblemDetails`, Vitest key-parity & literal-ban gates, and Playwright `pt-BR` smoke suite.
- **Out of Scope / Boundaries:** Backend-generated CSV/PDF export localization, dynamic localized browser `<title>` per route, user-entered business data (campaign names, terms, partner names), and languages other than `pt-BR` and `en`.

## 2. Official pt-BR Domain Glossary
| Canonical Term | pt-BR Translation |
| :--- | :--- |
| Partner | **Sócio** |
| Quotas | **Cotas** |
| Cap Table | **Quadro Societário** |
| Treasury | **Tesouraria** |
| Campaign | **Campanha** |
| Adhesion | **Adesão** |
| Lot | **Lote** |
| Write-off | **Baixa** |
| Approvals | **Aprovações** |

## 3. Current Behavior (Consolidated BDD / Gherkin)

### Behavior 1: Portuguese (`pt-BR`) default on first visit
- **Given** a user opens PartnerShip with no `partnership.lang` saved in `localStorage`
- **When** the application initializes
- **Then** `<html lang>` is set to `pt-BR`, the global `pt-BR` catalog is preloaded before first paint, and currency/numbers/dates format in `pt-BR` (`R$ 1.234,56`, `1.000`, `14/12/2026`).

### Behavior 2: Runtime `PT | EN` switching & persistence
- **Given** the user clicks `PT` or `EN` in `ui-language-switcher` (shell top bar or `/login` / `/register`)
- **When** the language changes
- **Then** UI copy, enum badges, and BRL/number/date formatting update immediately without a full page reload, `<html lang>` updates, and the selection persists in `localStorage`.

### Behavior 3: Canonical backend error & additive `errorCodes` translation
- **Given** an API request fails with a ProblemDetails `code` (e.g., `campaign.insufficient_quotas`, `auth.invalid_credentials`, `partner.conflict`) or HTTP 400 `ValidationProblemDetails` carrying additive `errorCodes`
- **When** `ApiErrorTranslatorService` parses the error
- **Then** the UI displays the localized `errors.{code}` or `errors.validation.{code}` message (falling back to `errors.http.{status}`) without exposing raw English backend `detail` text.

## 4. Business Rules & Invariants
- **BR-01 (Canonical Backend Contracts):** Enum values, DB columns, REST field names, and error codes remain English/canonical; only UI display labels and messages are localized.
- **BR-02 (Additive 400 Contract):** `ValidationProblemDetails` preserves RFC 7807 `errors` untouched and adds `errorCodes: { [camelCaseField]: string[] }` as a ProblemDetails extension.
- **BR-03 (100% Catalog Parity & Literal Ban):** CI/Vitest (`i18n-catalog.spec.ts`) enforces exact key parity between `pt-BR.json` and `en.json` across global + all 7 scopes and bans hardcoded `'en-US'`/`'pt-BR'` formatting calls in `src/app`.

## 5. Interfaces, Data & UI References
- **Backend:** `ValidationExtensions.ToErrorCodeDictionary()`, `ApiProblemHelpers.ToValidationProblem()`, `GlobalExceptionHandler.cs`, `AuthEndpoints.cs`, 13 FluentValidation validators with `.WithErrorCode(...)`.
- **Frontend:** `core/i18n/{language.service.ts, locale-format.service.ts, transloco-loader.ts, api-error-translator.service.ts}`, `shared/ui/ui-language-switcher.component.ts`, `public/i18n/{pt-BR,en}.json`, `public/i18n/{auth,dashboard,campaigns,approvals,treasury,partners,design-system}/{pt-BR,en}.json`.
- **Tests:** `core/i18n/i18n-catalog.spec.ts`, `e2e/fixtures.ts`, `e2e/i18n-pt-br.spec.ts`, `tests/Partnership.UnitTests/GlobalExceptionHandlerTests.cs`.
