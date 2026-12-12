# REBIRTH OS — Pilot Operations v1.0: Controlled Pilot Charter

**Product:** REBIRTH OS (*Give Resources Another Life.*) — Circular Resource Intelligence and Recovery Platform  
**Operator / Sponsor:** Byzantine Nexus NG  
**Baseline Code & Security Commit:** `5468e6f` (`main`, `v0.9.2` — Technical Classification: `A. READY FOR CONTROLLED PILOT`)  
**Deployed Application:** https://rebirth-os.web.app (`rebirth-os`, Firebase Spark Free Tier)  
**Pilot Geography:** Dutse, Jigawa State, Nigeria *(licensed recycler escalation nationally where no permitted local recycler exists)*  
**Initial Vertical:** Electrical and Electronic Equipment (EEE), including e-waste  
**Operational Status:** **Phase 1 Preparation — Field Operations Have NOT Begun (`0` actual pilot assets, organisations, or recoveries)**

---

## 1. Purpose & Pilot Objectives

This Charter defines the operational boundary, governance structure, and validation goals for an evidence-driven, supervised controlled pilot of REBIRTH OS in **Dutse, Jigawa State, Nigeria**.

### Core Validation Objectives
Determine whether REBIRTH OS can reliably coordinate, document, and trace the assessment, repair, refurbishment, reuse, and appropriately authorised recycling of retired or underutilized EEE across ten operational dimensions:
1. Interface and workflow **usability** under real Nigerian institutional/SME internet conditions.
2. **Asset registration** accuracy and metadata completeness.
3. **Assessment consistency** via deterministic rules (`rulesVersion: 1.0.0`).
4. **Digital Rebirth Passport (DRP)** traceability via `REB-COUNTRY-YEAR-UNIQUEID` and QR views.
5. **Partner accountability** through credential review, 1-year expiry enforcement, and hazardous exclusion.
6. **Chain-of-custody documentation** with explicit distinction between self-recorded, attested, and verified events.
7. **Recovery outcome evidence** backed by measured weights and documented artefacts rather than unsubstantiated claims.
8. **Operational reporting** (CSV exports, audit logs, KPI tracking).
9. **Data quality** (deduplication by `resourceId`, currency/unit consistency).
10. **User and partner trust** regarding data privacy, fee transparency, and safety boundaries.

---

## 2. Phase A — Verified Technical Capability Matrix (Baseline `5468e6f`)

The matrix below reflects direct source, service, Firestore Security Rules (`firebase/firestore.rules`), and emulator test inspection—never frontend labels alone.

| Capability | Existing Verified Implementation | Missing Requirement / Pilot Gap | Primary Source Evidence |
| :--- | :--- | :--- | :--- |
| **User and organisation management** | Email/Password auth (`firebase/auth`), `AuthContext`, `AuthGuard`, `AdminGuard`, 10 RBAC roles, org creation, `collectionGroup('members')` tenant scoping, email-verified invitations, `SUSPENDED` / `DELETION_REQUESTED` blocking in rules. | Multi-step manual data-erasure SLA runbook under Spark (no automated Cloud Functions purge); external NDPA 2023 legal review pending. | `src/services/authService.ts`, `src/features/auth/AuthContext.tsx`, `src/domain/roles.ts`, `firebase/firestore.rules` (`L79-160`), `tests/unit/routeGuards.test.tsx` |
| **Asset registration** | Typed Zod validation (`resourceRegistrationSchema`), ISO country/currency neutrality, ownership & consent flags, condition enum incl. `HAZARDOUS_DAMAGED`, lifecycle state machine (`canTransitionLifecycleStatus`). | Registration form (`RegisterResourcePage.tsx`) only exposes 1 inline `evidenceRefText` input despite schema `.max(10)`; zero persistent binary file upload on Spark. | `src/validation/schemas.ts`, `src/services/resourceService.ts`, `src/features/resources/RegisterResourcePage.tsx`, `firebase/firestore.rules` (`L163-184`) |
| **AI-assisted assessment** | Deterministic explainable rules (`evaluateResourceAssessment`, `v1.0.0`), 5 recommendations, confidence & evidence completeness score, missing-info prompts, storage-wipe reminder, hard hazardous escalation (`SPECIALIST_REVIEW_REQUIRED`, `humanReviewRequired: true`). | Assessment history works per resource/org; `/app/assessments` requires an existing registered resource first; rules assessment is **not** a physical safety inspection. | `src/domain/assessment.ts`, `src/services/assessmentService.ts`, `src/features/assessments/AssessmentPage.tsx`, `tests/unit/assessment.test.ts` |
| **Digital Rebirth Passport** | Unique `REB-CC-YYYY-XXXX` issuance, public QR route `/passport/:passportNumber` reading field-whitelisted `publicPassports` (`allow list: if false`), raw `passports` isolated to tenant/admin, client-side SHA-256 verification. | Issuance creates `passports`, `events`, `resources` update, and `publicPassports` sequentially (not atomic `writeBatch`); `publicPassports` update/sync requires admin/owner rule alignment if verified later. | `src/domain/passport.ts`, `src/services/passportService.ts`, `src/features/passports/PassportDetailPage.tsx`, `firebase/firestore.rules` (`L199-336`), `tests/unit/passportProjection.test.tsx` |
| **Recovery partners** | Partner application (`PENDING`), transparent matching scorer (`rankRecoveryPartners`) hard-blocking non-verified/expired/non-hazardous partners from hazardous WEEE, admin 1-yr verify/reject + local `Suspend` action & expired directory filter. | Only 4 DB `VerificationStatus` states (`PENDING`, `VERIFIED`, `REJECTED`, `SUSPENDED`); `DRAFT`/`SUBMITTED`/`UNDER_REVIEW`/`EXPIRED` workflow & structured permit-attachment review UI not yet modeled separately. | `src/domain/matching.ts`, `src/services/partnerService.ts`, `src/features/partners/PartnersPage.tsx`, `src/features/admin/AdminPages.tsx`, `tests/unit/matching.test.ts` |
| **Chain of custody** | Append-only `passports/{id}/events/{eventId}` & `publicPassports/{num}/events` (`allow update, delete: if false`), SHA-256 `previousEventHash` chaining, `ATTESTED` restricted to `isPartnerMember()`, `INDEPENDENTLY_VERIFIED` restricted to `isPlatformAdmin()`. | Client SHA-256 hash is tamper-evident only, not server-signed; public QR currently writes `location` string directly (SOP must restrict users to city/state granularity). | `src/services/passportService.ts`, `src/domain/passport.ts`, `firebase/firestore.rules` (`L234-336`), `tests/security/firestore.rules.test.ts` (`E.1`) |
| **Marketplace** | Public `/marketplace` (`status == 'PUBLISHED'`), ISO minor-unit pricing (zero card collection), enquiry state machine (`IN_NEGOTIATION → AGREED → COMPLETED`), rules blocking self-buy, draft buy, negative prices, buyer completion; local `HAZARDOUS_DAMAGED` listing block. | Buyer/seller cannot attach formal dispute resolution notes inside `AdminTransactionsPage` yet (read-only oversight table added in `cb89110`). | `src/services/marketplaceService.ts`, `src/domain/lifecycle.ts`, `src/features/marketplace/MarketplacePage.tsx`, `firebase/firestore.rules` (`L339-405`), `tests/security/firestore.rules.test.ts` (`F.1`) |
| **Impact reporting** | `resourceId` deduplication keeping highest `VerificationLevel`, strict separation of `estimatedWeightGrams`, `measuredWeightGrams`, `verifiedWeightGrams`, RFC-4180 formula-safe CSV export, Recharts counts (`v1.0.0`). | `AdminPassportsPage` verifies passports independently, but `impactRecords` currently lacks a dedicated admin verification button (`verifiedWeightGrams` upgrade UI) and `createImpactRecord` client input relies on user-entered `passportId` (P1 gap). | `src/domain/impact.ts`, `src/services/impactService.ts`, `src/features/impact/ImpactAnalyticsPage.tsx`, `src/lib/csv.ts`, `tests/unit/impact.test.ts` |
| **Admin oversight** | Live `AdminUsersPage`, `AdminOrganisationsPage`, `AdminPartnersPage` (now incl. `Suspend`), `AdminPassportsPage`, `AdminMarketplaceModerationPage`, `AdminTransactionsPage`, `AdminAuditPage`, with `isPlatformAdmin()` first in `firestore.rules` (`15/15` emulator tests). | `/admin/config` remains a static placeholder (`AdminModulePage`), and there is no live admin UI for `supportTickets` triage or `impactRecords` independent review (`P1` gap). | `src/services/adminService.ts`, `src/features/admin/AdminPages.tsx`, `src/App.tsx`, `firebase/firestore.rules`, `tests/security/firestore.rules.test.ts` (`J.1`) |

---

## 3. Classification & Non-Representation Notice

- **Existing Verified Functionality:** Client SPA (`v0.9.2`, commit `5468e6f`), `15/15` Firestore Emulator security tests, `0` runtime `npm audit` vulnerabilities, Fraud Defense App Check (`TOKEN VERIFIED`).
- **Planned / External Requirements:** Physical onboarding of real Dutse institutions, legal review under NDPA 2023, NESREA/state environmental permit verification for partners, and `SUPER_ADMIN` review workflows.
- **Explicit Boundaries:**
  - REBIRTH OS acts strictly as a **digital coordination, traceability, and assessment support platform**.
  - REBIRTH OS does **NOT** act as a government regulator, environmental licensing authority, legal certification body, or physical waste-processing operator.
  - **Actual Pilot Traction as of `2026-12-12`:** `0` participating pilot organisations, `0` verified recovery partners, `0` pilot assets recovered, `0` claimed CO2e savings.
