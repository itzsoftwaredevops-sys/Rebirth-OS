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
| **Digital Rebirth Passport** | Unique `REB-CC-YYYY-XXXX` issuance, public QR route `/passport/:passportNumber` reading field-whitelisted `publicPassports` (`allow list: if false`), raw `passports` isolated to tenant/admin, client-side SHA-256 verification. Phase 3B/3B.6 upgraded `issuePassportForResource()` to atomic `runTransaction` + `resourcePassportLocks/{resourceId}` (supporting authorised org-member issuance and read-time + write-time PII/coarse-location sanitization). | Client SHA-256 hash chain is tamper-evident only without server signing; `getPublicPassportByNumber()` enforces read-time redaction cleanly for any legacy unmigrated titles/locations. | `src/domain/passport.ts`, `src/domain/privacy.ts`, `src/services/passportService.ts`, `src/features/passports/PassportDetailPage.tsx`, `firebase/firestore.rules`, `tests/unit/passportProjection.test.tsx`, `tests/unit/publicPrivacy.test.ts` |
| **Recovery partners** | 7-state lifecycle (`DRAFT → SUBMITTED → UNDER_REVIEW → VERIFIED / REJECTED / SUSPENDED / EXPIRED`) enforced in `firestore.rules` & `adminService.ts`, transparent matching scorer (`rankRecoveryPartners`), 1-year expiry enforcement, hazardous disqualification for non-verified/non-hazardous partners. | Physical partner vetting (CAC ID, NESREA/state permits, workshop walkthrough, safety pledge) remains OPEN externally (`0` verified partners in production). | `src/domain/matching.ts`, `src/domain/lifecycle.ts`, `src/services/partnerService.ts`, `src/services/adminService.ts`, `src/features/admin/AdminPages.tsx`, `tests/unit/matching.test.ts` |
| **Chain of custody** | Append-only `passports/{id}/events/{eventId}` & `publicPassports/{num}/events` (`allow update, delete: if false`), `existsAfter` private-event linking rule (`F03-6`), structured `City / State / Country` inputs & server-side public PII checks, `ATTESTED` restricted to `isPartnerMember()`, `INDEPENDENTLY_VERIFIED` restricted to `isPlatformAdmin()`. | Client SHA-256 hash is tamper-evident only; offline waybill/weighbridge verification remains manual under Spark. | `src/services/passportService.ts`, `src/domain/passport.ts`, `src/domain/privacy.ts`, `firebase/firestore.rules`, `tests/security/firestore.rules.test.ts` |
| **Marketplace** | Public `/marketplace` (`status == 'PUBLISHED'`), ISO minor-unit pricing, enquiry state machine (`IN_NEGOTIATION → AGREED → COMPLETED`), rules blocking self-buy, draft buy, negative prices, `HAZARDOUS_DAMAGED` condition, and buyer completion; `/admin/support` dispute resolution workflow added. | Escrow and online card payments remain intentionally disabled on Firebase Spark (enquiry-only). | `src/services/marketplaceService.ts`, `src/domain/lifecycle.ts`, `src/features/marketplace/MarketplacePage.tsx`, `firebase/firestore.rules`, `tests/security/firestore.rules.test.ts` |
| **Impact reporting** | `resourceId` deduplication keeping highest `VerificationLevel`, weight tier separation, RFC-4180 formula-safe Net & Full Audit CSV exports, dedicated `/admin/impact` review queue requiring documentary `evidenceReference` (`>= 3` chars), positive integer weight, non-self-approval, rationale (`>= 5` chars), and monotonic `reviewHistory`. | External physical calibration/weighbridge verification remains an offline operational check (`0` verified outcomes in production). | `src/domain/impact.ts`, `src/services/impactService.ts`, `src/services/adminService.ts`, `src/features/impact/ImpactAnalyticsPage.tsx`, `src/features/admin/AdminPages.tsx`, `tests/unit/impact.test.ts` |
| **Admin oversight** | Live `AdminOverviewPage` (using server-side `getCountFromServer` cohort aggregates), `AdminUsersPage`, `AdminOrganisationsPage`, `AdminPartnersPage`, `AdminPassportsPage`, `AdminMarketplaceModerationPage`, `AdminImpactReviewPage`, `AdminSupportDisputesPage` (isolated `privateNotes`), `AdminInterviewsPage` (`0 / 33` anonymised register), `AdminTransactionsPage`, `AdminAuditPage`. | Operational readiness still awaits external legal approval, offline partner due diligence, and App Check enforcement rollout monitoring. | `src/services/adminService.ts`, `src/services/interviewService.ts`, `src/features/admin/AdminPages.tsx`, `firebase/firestore.rules`, `tests/security/firestore.rules.test.ts` |

---

## 3. Classification & Non-Representation Notice

- **Historical Phase 1 Snapshot Note (`5468e6f`) vs Current Local State (`Phase 3B`):** This Charter originated at baseline `5468e6f` (`v0.9.2`, `15/15` emulator tests) prior to Phase 2 (`fc3b21c`), v0.9.3 (`2feb021`), and local Phase 3B remediation. Table 2 above has been reconciled to reflect local Phase 3B controls (not yet deployed to production).
- **Existing Verified Production Baseline (`2feb021`):** Client SPA (`v0.9.3`), Fraud Defense App Check (`TOKEN VERIFIED`, enforcement OFF pending traffic monitoring), live `/admin/support` & `/admin/impact` workflows.
- **Planned / External Requirements:** Physical onboarding of real Dutse institutions, legal review under NDPA 2023, NESREA/state environmental permit verification for partners, and separate operator approval to deploy Phase 3B changes.
- **Explicit Boundaries:**
  - REBIRTH OS acts strictly as a **digital coordination, traceability, and assessment support platform**.
  - REBIRTH OS does **NOT** act as a government regulator, environmental licensing authority, legal certification body, or physical waste-processing operator.
  - **Actual Pilot Traction as of `2026-12-12`:** `0` participating pilot organisations, `0` verified recovery partners, `0` pilot assets recovered, `0` claimed CO2e savings.
