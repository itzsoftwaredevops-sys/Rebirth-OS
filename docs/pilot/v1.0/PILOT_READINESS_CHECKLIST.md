# REBIRTH OS — Pilot Operations v1.0: Controlled Pilot Readiness Checklist

**Target Geography:** Dutse, Jigawa State, Nigeria (EEE Vertical)  
**Rule:** Distinguish technical readiness from operational, legal, and field readiness. Do **not** begin field asset intake until all **P0 / P1** human gates are signed off.

---

## 1. Technical Platform Readiness (Existing Verified Functionality)

- [x] **Hosting & Security Headers (`cb89110`):** https://rebirth-os.web.app serving `HTTP 200` with CSP, `X-Frame-Options: DENY`, `nosniff`, strict `Referrer-Policy`.
- [x] **Firestore Security Rules (`15/15` Emulator Pass):** Authentication, active account gating, tenant isolation, `SUPER_ADMIN` role lock, PII-free `publicPassports`, `ATTESTED` partner role gating, marketplace safeguards, and `SUPER_ADMIN` collection queries verified (`tests/security/firestore.rules.test.ts`).
- [x] **Firebase App Check (`TOKEN VERIFIED`):** Google Cloud Fraud Defense (`ReCaptchaEnterpriseProvider`) live minting verified (`HTTP 200` on `:exchangeRecaptchaEnterpriseToken`), monitoring active.
- [x] **Dependency Hygiene:** `npm audit --omit=dev` = **`0 vulnerabilities`** (`zod@4.6.7`, `@grpc/grpc-js@1.14.7`) verified online (`2026-12-12T08:55:50Z`).
- [x] **Public Production Cleanliness:** Both historical `[E2E TEST]` listings moderated (`TOTAL_PUBLISHED=0` confirmed live), live read-only smoke test passed (`1/1`, `18.2s`).
- [x] **Phase 2 P1 Engineering Remediation Built & Verified Locally (`59/59` Unit + `18/18` Emulator Rules):** Atomic passport transactions (`G-02`), impact record review (`G-01`), support/dispute controls (`G-05`), 7-state partner lifecycle (`G-06`), and Spark DSAR runbook (`G-03` ops) implemented and passing locally.
- [ ] **Phase 1 + Phase 2 Release Deployment (Pending Operator Approval):** Deploy updated `firebase/firestore.rules` (for `getAfter()` atomic batches, partner 7-state & non-self-approval, admin impact/support/dispute rules) AND `dist/` Hosting bundle (`firebase deploy --only firestore:rules,hosting --project rebirth-os`).

## 2. Operational & Documentation Readiness (Phase 1 Completed)

- [x] **Pilot Charter & Factual Capability Matrix:** `PILOT_CHARTER.md`
- [x] **Explicit Scope & Hazardous Exclusions:** `PILOT_SCOPE_AND_EXCLUSIONS.md`
- [x] **Partner Verification Criteria & Status Mapping:** `PARTNER_ONBOARDING_FRAMEWORK.md`
- [x] **Deterministic Assessment & Safety Standard:** `EEE_ASSET_ASSESSMENT_STANDARD.md`
- [x] **DRP Lifecycle & Public/Private Redaction Standard:** `DIGITAL_REBIRTH_PASSPORT_OPERATIONS.md`
- [x] **Chain of Custody & 3-Tier Verification Rules:** `CHAIN_OF_CUSTODY_STANDARD.md`
- [x] **Impact Measurement & Zero-CO2e-Fabrication Framework:** `IMPACT_MEASUREMENT_FRAMEWORK.md`
- [x] **Data Governance, Privacy & 7 Incident Procedures:** `DATA_GOVERNANCE_AND_PRIVACY.md`
- [x] **13 Role-Based Standard Operating Procedures:** `PILOT_STANDARD_OPERATING_PROCEDURES.md`
- [x] **Success Targets (`5 / 3 / 100 / 50`) & Quality Metrics:** `PILOT_SUCCESS_METRICS.md`
- [x] **Pilot Risk Register & Implementation Gap Analysis:** `PILOT_RISK_REGISTER.md`, `PILOT_IMPLEMENTATION_GAP_ANALYSIS.md`

## 3. External Validation & Field Launch Gates (Must Complete Before Day-1 Field Intake)

- [x] **Spark DSAR & Manual Erasure Runbook:** `docs/operations/DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md` completed and cross-linked.
- [ ] **Legal Review (NDPA 2023):** External Nigerian legal counsel reviews participant consent notice, cross-border cloud storage disclosure, and 30-day manual DSAR erasure procedure.
- [ ] **Pilot Agreements:** At least initial Dutse/Jigawa participating institutions sign pilot participation agreements (acknowledging ownership, data sanitization, and zero guaranteed recovery value).
- [ ] **Recovery Partner Vetting (`>= 1` Repair, `>= 1` Refurbisher, `>= 1` Permitted Recycler):** Physical/video premise checks completed offline, signed non-hazardous safety pledges collected, and valid NESREA / state environmental permits verified for any hazardous-capable recycler.
- [ ] **App Check Enforcement Decision:** 48–72h monitoring confirms `Verified Requests > 95%`, and Cloud Firestore App Check enforcement is safely enabled.
