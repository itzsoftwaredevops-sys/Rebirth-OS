# Changelog

All notable changes to REBIRTH OS are documented in this file using [Semantic Versioning](https://semver.org/).

## [0.9.2] - 2026-12-12

### Security Closure, Dependency Remediation, Operations & Dutse Pilot Preparation

- **Dependency Remediation (`package.json`, `src/validation/schemas.ts`, `tests/unit/validation.test.ts`):** Added semver-compatible override `"@grpc/grpc-js": "^1.14.7"` and upgraded `zod` to `^4.6.7` (`zod/v4` with `@hookform/resolvers@5.9.2`), resolving all 5 high-severity runtime advisories including `GHSA-mrhx-c7xc-m3w5` (`npm audit --omit=dev` now reports `0 vulnerabilities`); expanded `tests/unit/validation.test.ts` to 6 tests; bumped version to `0.9.2`.
- **Admin Console & Firestore Rules Fix (`firebase/firestore.rules`, `src/services/adminService.ts`, `src/features/admin/AdminPages.tsx`, `src/App.tsx`):** Short-circuited `isPlatformAdmin()` first on collection `read` rules so `/admin/marketplace` and `/admin/transactions` queries do not fail permission short-circuiting; implemented live `AdminTransactionsPage` for `/admin/transactions` and surfaced error banners across all admin tabs.
- **Firebase App Check (`src/infrastructure/firebase/client.ts`, `tests/unit/appCheckConfig.test.ts`):** Switched App Check web attestation provider to `ReCaptchaEnterpriseProvider` (Google Cloud Fraud Defense, Spark-compatible) and updated env unit tests (`49/49` unit tests passing).
- **Security & Baseline Audit Docs:** Executed `npm run test:rules` against the live Firebase Firestore Emulator (`cloud-firestore-emulator-v1.22.0.jar`, Eclipse Temurin JDK `21.0.13.1+2-LTS`) with **15/15 scenarios (`A–J`) passing** against `firebase/firestore.rules`; added/updated `docs/releases/V0.9.2_BASELINE.md`, `docs/releases/V0.9.2_FINAL_SECURITY_CLOSURE.md`, `docs/security/V0.9.2_FIRESTORE_SECURITY_VERIFICATION.md`, `docs/security/V0.9.2_APP_CHECK_READINESS.md` (`TOKEN VERIFIED` with Fraud Defense on live `cb89110`), `docs/security/V0.9.2_ZOD_ADVISORY_ASSESSMENT.md`, and `docs/security/V0.9.2_DEPENDENCY_AUDIT.md`.
- **Operational Readiness & Live Verification:** Added `docs/operations/V0.9.2_TEST_DATA_CLEANUP.md` (`COMPLETED & VERIFIED` — `TOTAL_PUBLISHED=0` post-deploy cleanup verified on `https://rebirth-os.web.app/marketplace`), `docs/operations/INCIDENT_RESPONSE.md`, `docs/operations/RECOVERY_AND_BACKUP.md` (documenting Spark backup/PITR limits), and `docs/operations/ADMINISTRATOR_RUNBOOK.md`.
- **Controlled Pilot Docs (Dutse / Jigawa Focus):** Added `docs/pilot/PILOT_OPERATIONS_PLAN.md`, `docs/pilot/PILOT_ONBOARDING_CHECKLIST.md`, and `docs/pilot/PILOT_METRICS.md` (planning targets explicitly separated from `0` actuals).
- **Release Decision:** Deployed `cb89110` (`firestore:rules` + `hosting`), verified live smoke test (`1/1` passed, `0` console/page/5xx errors) and App Check token exchange (`HTTP 200`), and updated `docs/releases/V0.9.2_RELEASE_READINESS.md` classifying `v0.9.2` as **`A. READY FOR CONTROLLED PILOT`**.

## [0.9.1] - 2026-12-12

### Security Hardening, App Check, Emulator Rules & Production E2E Verification

- **Baseline & Audit Docs:** Added `docs/security/V0.9.1_BASELINE_REPORT.md`, `docs/security/APP_CHECK_CONFIGURATION.md`, `docs/security/FIRESTORE_EMULATOR_AUDIT.md`, `docs/testing/PRODUCTION_E2E_REPORT.md`, and `docs/releases/V0.9.1_RELEASE_READINESS.md`.
- **Firebase App Check Integration:** Initialized `initializeAppCheck` with standard `ReCaptchaV3Provider` in `src/infrastructure/firebase/client.ts` before `getAuth`/`getFirestore`, added typed env config in `src/config/env.ts` and `.env.example`, gated debug tokens strictly behind `import.meta.env.DEV`, and updated `firebase.json` CSP for reCAPTCHA v3 origins. Added unit tests in `tests/unit/appCheckConfig.test.ts`.
- **Firestore Emulator Security Test Suite:** Added `@firebase/rules-unit-testing@^4.0.0`, `vitest.rules.config.ts`, `"test:rules"` script, and `tests/security/firestore.rules.test.ts` covering Scenarios A–I against `firebase/firestore.rules` (execution blocked locally pending Java 21+ installation).
- **Production E2E Suite:** Added `@playwright/test`, `playwright.config.ts`, `"test:e2e"` script, and `tests/e2e/production-smoke.spec.ts` verifying all 20 workflows end-to-end against `https://rebirth-os.web.app` with disposable test accounts (`2/2` passed, `0` console/page/5xx errors).
- **Marketplace Self-Enquiry UX Fix:** Disabled self-enquiry button (`Your Listing`) and surfaced specific error messages in `src/features/marketplace/MarketplacePage.tsx`.
- **Version:** Bumped `package.json` to `0.9.1`.
- **Hosting Deployment (`2026-12-12T05:17:47Z`):** Deployed commit `91bed42` via Hosting-only deploy (`firebase deploy --only hosting --project rebirth-os`, `30` files) to `https://rebirth-os.web.app` and verified updated CSP headers, clean App Check/Firebase startup, mobile smoke tests, and public `/marketplace` loading.

## [Unreleased]

### Phase 9 — Pilot, Commercial Readiness & Hult Prize Package (v0.9.0-rc)

- Added `PILOT_PLAN.md` with 90-day Lagos/Abuja pilot targets (explicitly labeled as targets), 12-step operational runbook, and 12-week schedule.
- Added `docs/business/COMMERCIAL_READINESS.md` covering the Business Model Canvas, Firebase Spark operating cost baseline, unit economics formulas, SOPs, risk register, and international expansion roadmap.
- Added `docs/business/HULT_PRIZE_PACKAGE.md` with executive summary, live product demo script, timed 4-minute pitch script (`0:00–4:00`), scorecard alignment, and pre-submission human checklist.
- Updated `README.md` with complete 13-document index and quick-start instructions.

### Phase 8 — Security, Quality Assurance, Admin Console & Deployment Readiness (v0.9.0-rc)

- Implemented live Platform Administration Console (`src/services/adminService.ts`, `src/features/admin/AdminPages.tsx`) for User Suspension, Organisation Verification, Recovery Partner Verification (1-year expiry), Passport Independent Verification, Marketplace Moderation, and Global Audit History.
- Implemented route-level code splitting (`React.lazy` + `Suspense`) in `src/App.tsx` and Vite `manualChunks` in `vite.config.ts`, eliminating all >500 kB bundle warnings.
- Added composite Firestore index `(passportNumber ASC, publicVisibility ASC)` in `firebase/firestore.indexes.json`.
- Added GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `typecheck`, `test`, and `build`.
- Executed production dependency audit (`npm audit --omit=dev`: 0 critical vulnerabilities).

### Phase 7 — Enterprise Management and Impact Intelligence (v0.5.0)

- Added `IMPACT_METHODOLOGY.md` defining evidence-tiered weight separation, double-counting prevention, and conversion-factor governance.
- Implemented `src/domain/impact.ts` (deduplication by `resourceId` prioritizing highest verification tier), `src/lib/csv.ts` (RFC-4180 + formula-injection-safe CSV export), and `src/services/impactService.ts`.
- Upgraded Enterprise Overview (`/app`) with live Firestore KPIs and built Impact Analytics (`/app/impact`) with Recharts outcome visualizations, documented recovery logging, and CSV exports.
- Added unit tests for impact deduplication, weight separation, and CSV escaping.

### Phase 6 — AI Assessment, Circular Marketplace & Partner Matching (v0.4.0)

- Implemented deterministic explainable resource assessment engine (`src/domain/assessment.ts`, `assessmentService.ts`, `/app/assessments`) with mandatory hazardous screening gating (`SPECIALIST_REVIEW_REQUIRED`, `humanReviewRequired: true`).
- Implemented transparent partner matching engine (`src/domain/matching.ts`, `partnerService.ts`, `/app/partners`) with hard safety exclusion of unverified or non-hazardous partners from hazardous WEEE.
- Implemented Circular Marketplace & Orders/Transactions (`marketplaceService.ts`, `/app/marketplace`, `/app/transactions`) with ISO currency minor-unit pricing, validated transaction state transitions, dispute reporting, and Pilot Mode zero-card-payment guardrails.
- Added unit tests for assessment rules and partner matching/hazardous gating.

### Phase 5 — Digital Rebirth Passport and Chain of Custody (v0.3.0)

- Implemented `resourceService.ts` (EEE resource intake, org/user-scoped listing, validated lifecycle state-machine transitions) and `passportService.ts` (`REB-COUNTRY-YEAR-UNIQUEID` issuance, append-only SHA-256 hash-chained custody events, public PII-redacted projection).
- Built Register Resource (`/app/resources/new`), My Resources (`/app/resources`), Resource Detail (`/app/resources/:resourceId`), Digital Rebirth Passports (`/app/passports`), Passport Detail with QR code & live chain-integrity check (`/app/passports/:passportId`), Recovery Tracking (`/app/recovery`), and Public QR Passport View (`/passport/:passportNumber`).
- Added 3-tier `VerificationBadge` (`Self-Recorded (Unverified)`, `Partner Attested`, `Independently Verified`) and tests for PII redaction and verification labels.

### Phase 4 — Core Application and Identity Management

- Built all 13 Public Website surfaces (`Home`, `About`, `How It Works`, `Solutions`, `Marketplace`, `Impact`, `Partners`, `Pricing`, `Contact`, `FAQ`, `Privacy`, `Terms`, and Authentication pages) with mobile-first responsive layout and anti-fabrication guardrails.
- Implemented Firebase Authentication workflows (`register`, `login`, `logout`, `email verification`, `password recovery`, `profile update`, `account deletion request`) with anti-enumeration error sanitization.
- Implemented `AuthContext`, active-organisation multi-tenant switcher, `AuthGuard` (blocking unauthenticated and suspended accounts), and `AdminGuard`.
- Built Authenticated modules: `Overview`, `Organisation Management`, `User & Membership Management` (with scoped invitations), `Notifications`, `Audit History` (append-only), and `Account Settings`.
- Added unit and component tests for auth error sanitization and route guards.

### Phase 3 — System Architecture & Technical Foundation (v0.1.0)

- Added `SYSTEM_ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SECURITY_MODEL.md`, `TESTING_STRATEGY.md`, and `FIREBASE_DEPLOYMENT.md`.
- Configured Firebase Spark Hosting, Emulator Suite, multi-tenant Firestore Security Rules (`firebase/firestore.rules`), and composite indexes (`firebase/firestore.indexes.json`).
- Initialized React 19 + TypeScript (strict) + Vite + Tailwind CSS v4 + TanStack Query + React Router + Zod + Vitest modular monolith foundation.
- Implemented core domain modules (`roles`, `types`, `lifecycle`, `currency`, `passport` SHA-256 chaining), centralised Zod validation schemas, international country/EEE category configs, Firebase client adapter, and unit test suite.

### Phase 2 — Product Requirements and Specification

- Added `PRODUCT_REQUIREMENTS.md` covering all 10 user roles, 13 public surfaces, 15 authenticated modules, 10 admin modules, resource registration requirements, and NFRs.
- Added `BUSINESS_MODEL.md` documenting target customer segments, configurable 7-stream revenue architecture, ISO currency/minor-unit rules, and pilot commercial activation gates.
- Added detailed Phase 2 product specifications under `docs/product/`:
  - `RBAC_PERMISSION_MATRIX.md`
  - `ROUTE_AND_WORKFLOW_SPEC.md`
  - `RESOURCE_AND_PASSPORT_SPEC.md`

### Phase 1 — Research, Discovery and Validation (In Progress: Primary Interviews Pending)

- Initialized repository structure, `.gitignore`, `README.md`, and `CONTRIBUTING.md`.
- Added `RESEARCH_METHODOLOGY.md` defining mixed-method research protocols, 33-interview sampling plan, semi-structured interview guides, and willingness-to-pay survey instruments.
- Added Phase 1 research deliverables under `docs/research/`:
  - `MARKET_RESEARCH_REPORT.md`
  - `COMPETITOR_MATRIX.md`
  - `CUSTOMER_PERSONAS.md`
  - `PROBLEM_VALIDATION_REPORT.md`
  - `CUSTOMER_JOURNEY_MAPS.md`
  - `REGULATORY_CONSIDERATIONS_REPORT.md`
  - `PARTNER_ACQUISITION_STRATEGY.md`
  - `MARKET_ASSUMPTIONS_REGISTER.md`
