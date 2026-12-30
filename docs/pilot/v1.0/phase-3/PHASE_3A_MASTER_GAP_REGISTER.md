# REBIRTH OS — Phase 3A: Master Prioritised Gap Register

**Audit Date (UTC):** `2026-12-12T13:05Z`  
**Baseline:** Commit `138c5c5` (`main`) / Live `2feb021` (`https://rebirth-os.web.app`)  
**Phase 3B Status Update (Local Only — Not Yet Deployed):** Canonical engineering items (`LEG-03`, `F03-1`–`F03-7`, `F04-1`, `F04-3`, `F04-6`, `MET-01`–`MET-03`, `GOV-02`) verified locally; **draft** UI & legal templates produced for `LEG-02`/`GOV-01`. External legal/partner/telemetry P0/P1 gates remain **OPEN**.
**Total Identified Audit Rows:** **`21` summary rows (`23` canonical findings reconciled in `PHASE_3B_GAP_RECONCILIATION.md`)**

---

## Priority Legend
- **P0 (Critical Launch Blocker):** Physical pilot asset intake **MUST NOT begin** until closed with objective evidence.
- **P1 (High Priority Pre-Scale / Pre-Enforcement Blocker):** Must close before partner/public pilot scale-up or App Check enforcement.
- **P2 (Medium Priority Hardening):** Direct-SDK Rules parity, UX privacy guardrails, cohort reporting, and doc alignment.
- **P3 (Low Priority Polish):** Error helper extraction and `/admin/config` UI.

---

| Gap ID | Workstream | Priority | Status | Concise Summary | Evidence Required to Close | Owner |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **LEG-01** | A (Legal) | **P0** | `NOT VERIFIED` | Zero external Nigerian legal counsel / DPCO review of NDPA 2023 + GAID 2025, DCMI tier, and Google Cloud cross-border storage. | Signed written legal review memo covering NDPA Parts V, VI, VIII & GAID 2025. | **Legal Counsel / Management** |
| **LEG-02** | A (Legal) | **P0** | `PARTIALLY VERIFIED` *(Local Drafts Only)* | Substantive clearly-marked `DRAFT — NOT LEGALLY APPROVED` copy implemented locally on `/privacy` & `/terms`; external Nigerian legal counsel approval & production deployment still pending. | Counsel-approved full Privacy Policy & Terms deployed to `/privacy` & `/terms`. | **Legal Counsel + Engineering** |
| **PAR-01** | B (Partners) | **P0** | `NOT VERIFIED` | `0` physical recovery partners vetted (`>= 1` Repair, `>= 1` Refurbisher, `>= 1` NESREA/JISEPA-permitted Recycler required). | Completed 5-stage offline checklists (`PHASE_3A_PARTNER_DUE_DILIGENCE_AUDIT.md`) + independent permit confirmation before `/admin/partners` approval. | **Operator + Partner** |
| **GOV-01** | C (Governance) | **P0** | `PARTIALLY VERIFIED` *(Draft Templates Created)* | Five unapproved legal draft templates created under `docs/pilot/v1.0/phase-3/legal-drafts/`; zero legal approvals or signed institutional/partner agreements exist. | Legal-reviewed contract templates + executed copies from initial pilot institutions/partners. | **Management + Legal Counsel** |
| **LEG-03** | A (Legal) | **P1** | `VERIFIED (Local Phase 3B)` | `registerAccount()` & `recordPolicyAcceptance()` persist `termsAcceptedVersion`, `privacyAcceptedVersion`, `termsAcceptedAt: serverTimestamp()`, & immutable `users/{uid}/policyAcceptances/{id}` atomically; enforced in Rules (`Scenario N`) + `authService.test.ts` (`6/6`). | Operator authorization to deploy updated Rules & Hosting. | **Engineering** |
| **LEG-04** | A (Legal) | **P1** | `PARTIALLY VERIFIED` | Immutable `auditLogs`/`events` vs. NDPA erasure right conflict needs legal carve-out; weekly Spark manual `DELETION_REQUESTED` sweep SOP needs live cadence log. | Legal memo confirming audit retention basis + operator weekly sweep log initialized. | **Legal Counsel + Operator** |
| **LEG-05** | A / C | **P1** | `PARTIALLY VERIFIED` | Draft DPA (`DRAFT_INSTITUTIONAL_DATA_PROCESSING_AGREEMENT.md`) & partner non-re-identification language authored; counsel sign-off and execution still OPEN. | Signed DPA / clauses embedded in `GOV-01` agreements. | **Legal Counsel + Management** |
| **APP-01** | D (App Check) | **P1** | `NOT VERIFIED` | Zero 48–72h Firebase Console telemetry export confirming `> 95%` Verified Requests on Cloud Firestore (`Enforcement OFF`). | Console metrics export (`48–72h`, `> 95%` verified) archived prior to Firestore enforcement. | **Operator** |
| **APP-02** | D (App Check) | **P1** | `NOT VERIFIED` | Zero multi-device / Dutse cellular / Brave-shield browser telemetry proving users aren't blocked by Fraud Defense or 10s WebChannel latency. | Recorded device matrix test results (Android Chrome, iOS Safari, cellular 3G/4G) + Playwright cold-timeout diagnosis. | **Operator + Engineering** |
| **F03-5** | E (Security) | **P1** | `VERIFIED (Local Phase 3B)` | Atomic `runTransaction` + `resourcePassportLocks/{resourceId}` enforces strict 1:1 resource-to-passport lock in `passportService.ts`, `firestore.rules`, `passportAtomic.test.ts`, & Emulator `Scenario K`. | Operator authorization to deploy updated Rules & Hosting. | **Engineering** |
| **MET-01** | F (Metrics) | **P1** | `VERIFIED (Local Phase 3B)` | Enforced integer `measuredWeightGrams`, documentary `evidenceReference >= 3` & positive `verifiedWeightGrams` for `APPROVED`, `reviewStatus` CSV columns, & separated Net/Audit CSV exports (`impact.test.ts`, Emulator `Scenario L`). | Operator authorization to deploy updated Rules & Hosting. | **Engineering** |
| **F03-1** | E (Security) | **P2** | `VERIFIED (Local Phase 3B)` | `isValidLifecycleTransition()` enforced on `resources` & `passports` updates in `firestore.rules` (Emulator `Scenario K`). | Operator authorization to deploy updated Rules. | **Engineering** |
| **F03-2** | E (Security) | **P2** | `VERIFIED (Local Phase 3B)` | `isValidPartnerTransition()` requires `UNDER_REVIEW` before `VERIFIED` promotion in `firestore.rules` (Emulator `Scenario M`). | Operator authorization to deploy updated Rules. | **Engineering** |
| **F03-3** | E (Security) | **P2** | `VERIFIED (Local Phase 3B)` | Mandatory `size() >= 5` reason/rationale enforced in Rules across `partners`, `impactRecords`, and `disputes` (Emulator `Scenarios L & M`). | Operator authorization to deploy updated Rules. | **Engineering** |
| **F03-4** | E (Security) | **P2** | `VERIFIED (Local Phase 3B)` | Monotonic `.hasAll()` append invariant on `impactRecords.reviewHistory` enforced in `firestore.rules` (Emulator `Scenario L`). | Operator authorization to deploy updated Rules. | **Engineering** |
| **F03-6** | E (Security) | **P2** | `VERIFIED (Local Phase 3B)` | `publicPassports/events` create requires `existsAfter(passports/{id}/events/{eventId})` + hash/type/level match on ALL creates (Emulator `Scenario K`). | Operator authorization to deploy updated Rules. | **Engineering** |
| **F03-7** | E (Security) | **P2** | `VERIFIED (Local Phase 3B)` | `resources` & `impactRecords` create rules enforce field bounds and `exists()` passport/resource references (Emulator `Scenarios A, B, L`). | Operator authorization to deploy updated Rules. | **Engineering** |
| **F04-1/3** | E (Privacy) | **P2** | `VERIFIED (Local Phase 3B)` | Programmatic PII regex rejection in `schemas.ts` (`F04-1`, `F04-3`), structured City/State/Country custody inputs on `PassportDetailPage.tsx`, & `sanitizePublicResourceTitle`/`sanitizePublicLocation` (`publicPrivacy.test.ts`). | Operator authorization to deploy Hosting. | **Engineering** |
| **GOV-02** | C (Docs) | **P2** | `VERIFIED (Local Phase 3B)` | Reconciled `PILOT_CHARTER.md`, `PARTNER_ONBOARDING_FRAMEWORK.md`, `IMPACT_MEASUREMENT_FRAMEWORK.md`, and `DATA_GOVERNANCE_AND_PRIVACY.md` with Phase 2/3B controls. | N/A | **Engineering** |
| **MET-02/03** | F (Metrics) | **P2** | `VERIFIED (Local Phase 3B)` | Added server-side `getCountFromServer()` cohort rollup in `AdminOverviewPage` (`cohortMetrics.test.ts`) & anonymised `/admin/interviews` register (`interviewRegister.test.ts`, Emulator `Scenario M`). | Operator authorization to deploy Hosting & Rules. | **Engineering** |
| **F04-6** | E (UX/Ops) | **P3** | `VERIFIED (Local Phase 3B)` | Extracted shared `sanitizeFirestoreError()` helper (`src/domain/privacy.ts`, `publicPrivacy.test.ts`); wired in `PassportDetailPage.tsx`. (`/admin/config` & CI rules job remain optional). | N/A | **Engineering** |

---

## Phase 3B.5 Independent Audit Addendum (`2026-12-12T15:00Z`)

**Audit Gate Classification:** **`C — NOT READY; MATERIAL BLOCKERS REMAIN`**  
**Full Evidence Reports:** [`PHASE_3B5_FINAL_DEPLOYMENT_READINESS_REPORT.md`](PHASE_3B5_FINAL_DEPLOYMENT_READINESS_REPORT.md) & [`PHASE_3B5_CANONICAL_FINDING_VERIFICATION.md`](PHASE_3B5_CANONICAL_FINDING_VERIFICATION.md)

| Audit Sub-Finding | Related Canonical ID | Priority | Audited Finding Summary (Code / Rules Evidence) | Required Pre-Deploy Action |
| :---: | :---: | :---: | :--- | :--- |
| **B-1 / B-3** | `LEG-03` | **P1** | `users/{uid}` create (`firestore.rules` L121–123) makes `termsAcceptedAt`/versions optional (`ACTIVE` user bypass via SDK), and `users/{uid}` update (`L146`) allows `deleteField()` on `termsAcceptedAt`. | Require acceptance on `users` create (`existsAfter(policyAcceptances)` / `== request.time`) and forbid deleting/mutating original `termsAcceptedAt`. |
| **B-2 / B-4** | `LEG-03` | **P2** | `policyAcceptances` allows `SUSPENDED` / profile-less writes (`isSignedIn()`) & arbitrary 3-char strings; abandoned Auth retry leaves orphan Auth account; `AuthPages.tsx` L145 masks batch errors with `sanitizeAuthError`. | Require `existsAfter(users/uid)` + `ACTIVE`, improve retry/error message in `RegisterPage`. |
| **C-4** | `F03-5` | **P1** | `passports` create (`firestore.rules` L307) enforces `ownerUid == request.auth.uid`, breaking org-member passport issuance (`passportService.ts` L143 sets `resource.ownerUid`), misses `organisationId == resource.organisationId`, legacy `2feb021` passports lack lock docs, and `ResourceDetailPage.tsx` L45 swallows `PassportConflictError`. | Align `ownerUid` & `organisationId` rule with `resources/{resourceId}`, backfill/handle legacy docs, surface conflict message in `ResourceDetailPage`. |
| **C-6** | `F03-7` | **P1** | `impactRecords` create (`firestore.rules` L587–590) only runs `exists()` on `passportId` & `resourceId` independently — allowing cross-tenant `impactRecords` bound to another org's `passportId` (exposed in `publicPassports`). | Require `get(passports/passportId).data.resourceId == resourceId` and ownership/org authorization on the referenced passport. |
| **E-1** | `MET-01` | **P1/P2** | `ImpactAnalyticsPage.tsx` (`L144–148`) Net CSV **does not** call `deduplicateImpactRecords()` and exports `PENDING_REVIEW` drafts; `aggregateImpactRecords` (`src/domain/impact.ts` L65–90) deduplicates *before* excluding `REJECTED`. | Filter `REJECTED` before deduplication in `impact.ts`; apply `deduplicateImpactRecords` (and `APPROVED`/verified distinction) in Net CSV. |
| **H-1** | Deployment | **P1** | Deploying new `firestore.rules` over live `2feb021` breaks `issuePassportForResource()` (`2feb021` writes no `resourcePassportLocks`); rollback of Hosting without Rules breaks passport issuance. | Adopt 2-phase expand-contract Rules rollout or coupled maintenance-window procedure + lock backfill check. |
| **C-1 / C-2 / C-3 / C-5 / F-1** | `F03-1/3/4/6`, `MET-03` | **P2** | Rules allow `"     "` whitespace reasons (`L565`, `L623`, `L702`), unconstrained `isPlatformAdmin()` bypass (`L247`, `L319`), unvalidated `reviewHistory` entry schema (`L624`), `publicPassports` status/timestamp mismatch (`L380`, `L430`), and unbounded `stakeholderInterviews` keys (`L711`). | Tighten Rules whitespace regex (`.*\\S.*`), field schemas, and `hasOnly` / parity checks + add Emulator tests. |
| **D-1 / D-2 / E-2 / G-1–G-4** | `F04-1/3/6`, `MET-02`, `GOV-02` | **P2** | `getPublicPassportByNumber()` (`L288–329`) omits read-time sanitization claimed in `PILOT_CHARTER.md` L41; `privacy.ts` misses Nigerian address markers & names; `adminGetCohortMetrics()` counts expired partners & non-deduped assessments/outcomes; `sanitizeFirestoreError` missing outside `PassportDetailPage`. | Add read-time sanitization, expand Nigerian address tokens cleanly, align cohort metrics semantics, wire shared error helper, and correct stale report claims. |

**Re-Audited Canonical Summary (`23` Phase 3A Findings + `F04-5`):** **`1`** canonical finding (`F03-2`, plus `F04-5` baseline) `VERIFIED`, **`18`** `PARTIALLY VERIFIED`, **`4`** (`LEG-01`, `PAR-01`, `APP-01`, `APP-02`) `NOT VERIFIED` (`OPEN`).

---

## Phase 3B.6 Remediation Traceability Addendum (Local Verified `2026-12-12`)

> **Preservation Notice:** All Phase 3A findings, Phase 3B entries, and Phase 3B.5 adversarial re-classifications above are preserved unaltered as historical audit record. Only engineering/Rules/documentation/privacy defects verified closed locally in Phase 3B.6 are updated below; external P0/P1 legal, partner, and App Check telemetry gates remain **OPEN**.

- **Technical Security & Domain Findings Closed Locally (`VERIFIED` in Phase 3B.6):** `LEG-03` (`B-1`–`B-4`), `F03-5` (`C-4`), `MET-01` (`E-1`), `F03-1` (`C-2`), `F03-3` (`C-1`), `F03-4` (`C-3`), `F03-6` (`C-5`), `F03-7` (`C-6`), `F04-1` (`D-1`), `F04-3` (`D-2`), `GOV-02` (`G-1`), `MET-02` (`E-2`), `MET-03` (`F-1`), `F04-6` (`G-3`), plus `H-1` Expand-Contract deployment/rollback strategy & Stage A Rules artifact.
- **Verification Evidence Executed Post-Edit (`Exit 0` across all 5 suites):**
  - `npm run typecheck` -> Exit `0`
  - `npm run test` -> **`17` files, `84/84` unit tests passed** (`16.60s`, Exit `0`)
  - `npm run test:rules` (Temurin Java `21.0.13.1`, Firestore Emulator) -> **`2` files, `24/24` tests passed** (`44.93s`, Exit `0`)
  - `npm run build` (`tsc -b && vite build`) -> Exit `0`
  - `npm audit --omit=dev` -> **`found 0 vulnerabilities`** (Exit `0`)
- **External P0 / P1 Gates Explicitly Kept `OPEN` (`NOT VERIFIED` / `PARTIALLY VERIFIED` pending non-code action):**
  - **P0:** `LEG-01` (Nigerian legal counsel / DPCO review), `LEG-02` (legal approval & deploy of Terms/Privacy drafts; Section 8 Children notice added in draft), `PAR-01` (`0` physically vetted recovery partners), `GOV-01` (counsel review & execution of 5 draft agreements).
  - **P1:** `LEG-04` (counsel audit-log carve-out & live sweep cadence log), `LEG-05` (counsel DPA role/region confirmation), `APP-01` (`48–72h >= 95%` live App Check telemetry), `APP-02` (Nigeria mobile/device telemetry matrix).
- **Traceability Authority:** See [`PHASE_3B6_FINAL_REMEDIATION_REPORT.md`](PHASE_3B6_FINAL_REMEDIATION_REPORT.md), [`PHASE_3B6_TEST_ASSURANCE_REPORT.md`](PHASE_3B6_TEST_ASSURANCE_REPORT.md), and [`PHASE_3B6_DEPLOYMENT_COMPATIBILITY_STRATEGY.md`](PHASE_3B6_DEPLOYMENT_COMPATIBILITY_STRATEGY.md).

---

## Phase 3B.8 Remediation Addendum (Local Hardening Following Phase 3B.7 Audit `2026-12-12`)

> **Historical Record Preservation:** All Phase 3A, 3B, 3B.5, 3B.6, and 3B.7 records remain unaltered. Phase 3B.8 closed the engineering, Rules, privacy, planner, and test-weakness findings independently reproduced in Phase 3B.7; external P0/P1 legal, partner vetting, and App Check telemetry gates remain **OPEN**. Technical Deployment Readiness stays **`B — CONDITIONALLY READY`** pending independent post-Phase-3B.8 verification.

- **Phase 3B.7 Findings Fixed Locally (`FIXED LOCALLY`):**
  - `ADV-5` (`F04-5` Verified Passport Event/Projection Immutability Lock) -> [`PHASE_3B8_VERIFIED_PASSPORT_IMMUTABILITY.md`](PHASE_3B8_VERIFIED_PASSPORT_IMMUTABILITY.md)
  - `ADV-1`, `ADV-2`, `ADV-3`, `B-4` UX (`LEG-03` Terms Acceptance & Passwordless Orphan Recovery) -> [`PHASE_3B8_TERMS_ACCEPTANCE_HARDENING.md`](PHASE_3B8_TERMS_ACCEPTANCE_HARDENING.md)
  - `DOM-P6`, `DOM-P7`, `DOM-P7b` (`F03-5` / `H-1` Deterministic Fail-Closed Lock Backfill Planner) -> [`PHASE_3B8_PASSPORT_LOCK_PLANNER_REMEDIATION.md`](PHASE_3B8_PASSPORT_LOCK_PLANNER_REMEDIATION.md)
  - `ADV-4` (Initial Passport Lifecycle State & `finalOutcome` Guard) -> [`PHASE_3B8_PASSPORT_LIFECYCLE_HARDENING.md`](PHASE_3B8_PASSPORT_LIFECYCLE_HARDENING.md)
  - `ADV-7a`, `ADV-7b`, `DOM-P8` (`MET-01` Evidence Immutability, Direct-Verified Block & Unified Net Eligibility) -> [`PHASE_3B8_IMPACT_EVIDENCE_AND_AGGREGATION.md`](PHASE_3B8_IMPACT_EVIDENCE_AND_AGGREGATION.md)
  - `ADV-6`, `DOM-P3`, `DOM-P4`, `DOM-P5` (`F04-1/3/6`, `F-1` RE2 `(?s)` PII Rules, Hardware Sanitizer, DMS/Title Scrub, Zero-Leak Error Helper) -> [`PHASE_3B8_PUBLIC_PRIVACY_AND_ERROR_HARDENING.md`](PHASE_3B8_PUBLIC_PRIVACY_AND_ERROR_HARDENING.md)
  - Replaced `ev-1` false-positive & compound `C-2` tests + documented Phase 3B.6 corrections -> [`PHASE_3B8_TEST_ASSURANCE_REPORT.md`](PHASE_3B8_TEST_ASSURANCE_REPORT.md) & [`PHASE_3B8_DOCUMENTATION_CORRECTIONS.md`](PHASE_3B8_DOCUMENTATION_CORRECTIONS.md)
- **Verification Evidence Executed Post-Edit:**
  - `npm run typecheck`: Exit `0`
  - `npm run test`: **`17` files, `90/90` unit tests passed** (`13.51s`, Exit `0`)
  - `npm run test:rules` (Temurin `21.0.13.1`, Firestore Emulator): **`2` files, `25/25` tests passed** (`23.97s`, Exit `0`)
  - `npm run build` (`tsc -b && vite build`): `2337 modules transformed`, built in `9.99s`, Exit `0`
  - `npm audit --omit=dev`: **`found 0 vulnerabilities`**, Exit `0`
- **External P0 / P1 Gates Kept `OPEN`:** `LEG-01`, `LEG-02`, `PAR-01`, `GOV-01`, `LEG-04`, `LEG-05`, `APP-01`, `APP-02`.
- **Master Authority:** [`PHASE_3B8_FINAL_REMEDIATION_REPORT.md`](PHASE_3B8_FINAL_REMEDIATION_REPORT.md).

---

## Phase 3B.10 Remediation Addendum (Local Hardening Following Phase 3B.9 Audit `2026-12-12`)

> **Historical Record Preservation:** All Phase 3A through Phase 3B.9 audit rows and addenda above remain unaltered. Phase 3B.10 closed all six residual engineering, migration-inventory, deployment-preflight, privacy, error-sanitisation, and Net-eligibility findings independently reproduced in Phase 3B.9; external P0/P1 legal, partner vetting, and App Check telemetry gates remain **OPEN**. Technical Deployment Readiness remains **`B — CONDITIONALLY READY`** pending independent Phase 3B.11 verification.

- **Phase 3B.9 Residuals Fixed Locally (`FIXED LOCALLY`):**
  - `RT-MIG-1` (Multi-Lock Conflict Detection & Bounded Read-Only Paginated Stage C Scanner) -> [`PHASE_3B10_PASSPORT_LOCK_INVENTORY_REMEDIATION.md`](PHASE_3B10_PASSPORT_LOCK_INVENTORY_REMEDIATION.md) & [`PHASE_3B10_READ_ONLY_SCANNER_DESIGN.md`](PHASE_3B10_READ_ONLY_SCANNER_DESIGN.md)
  - `RT-OPS-1` (Fail-Closed Stage-Aware Deployment Config & Preflight CLI) -> [`PHASE_3B10_STAGE_A_B_C_D_DEPLOYMENT_GUARDRAILS.md`](PHASE_3B10_STAGE_A_B_C_D_DEPLOYMENT_GUARDRAILS.md)
  - `RT-IMP-1` (`impactRecords` Measurement Immutability, Exact `List.concat()` `reviewHistory` Prefix & Server Timestamp Enforcement) -> [`PHASE_3B10_IMPACT_EVIDENCE_AND_REVIEW_HISTORY.md`](PHASE_3B10_IMPACT_EVIDENCE_AND_REVIEW_HISTORY.md)
  - `RT-PRIV-1` (Case-Insensitive `(?si)` URL Rules, Decimal GPS Rules & Backing Private Passport Read Guards) -> [`PHASE_3B10_PUBLIC_PRIVACY_HARDENING.md`](PHASE_3B10_PUBLIC_PRIVACY_HARDENING.md)
  - `RT-ERR-1` & `RT_DOM_3` (Fail-Closed Firebase Error Sanitisation & Canonical `resourceId` Net Eligibility Enforcement) -> [`PHASE_3B10_ERROR_SANITISATION_AND_NET_ELIGIBILITY.md`](PHASE_3B10_ERROR_SANITISATION_AND_NET_ELIGIBILITY.md)
- **Verification Evidence Executed Post-Edit (`Exit 0` across all 5 validation commands):**
  - `npm run typecheck`: Exit `0`
  - `npm run test`: **`19` files, `108/108` unit tests passed** (`16.39s`), Exit `0`
  - `npm run test:rules` (Temurin OpenJDK `21.0.13.1`, Firestore Emulator): **`2` files, `27/27` tests passed** (`29.34s` Vitest / `48s` total), Exit `0`
  - `npm run build` (`tsc -b && vite build`): `2337` modules transformed, built in `10.22s`, Exit `0`
  - `npm audit --omit=dev`: **`found 0 vulnerabilities`**, Exit `0`
- **External P0 / P1 Gates Kept `OPEN`:** `LEG-01`, `LEG-02`, `PAR-01`, `GOV-01`, `LEG-04`, `LEG-05`, `APP-01`, `APP-02`.

---

## Phase 3B.11 Independent Adversarial Audit Addendum (`2026-12-12`)

> **Preservation & Audit Notice:** All Phase 3A through Phase 3B.10 findings and reports above remain preserved unaltered. Phase 3B.11 independently audited Phase 3B.10 fixes strictly in audit-only mode (`HEAD = 138c5c5`, live `2feb021` untouched). Verification confirmed `RT-ERR-1`, `RT_DOM_3`, and all prior cross-phase controls (`F-01`, `F-02`, `C-4`, `C-6`, `B-1`–`B-4`, `ADV-1`–`7`, `3B.8`) cleanly hold, while reproducing two P1/P2 blockers (`AUD-3B11-2`, `AUD-3B11-1`) and five P2/P3 hardening items (`AUD-3B11-3`–`7`) that keep Technical Deployment Readiness at **`B — CONDITIONALLY READY`** and Physical Pilot Readiness at **`C — NOT READY FOR PHYSICAL PILOT`**.

| Audit ID | Sev. | Related Control | Summary of Independently Verified Evidence | Status |
| :---: | :---: | :---: | :--- | :---: |
| **`AUD-3B11-2`** | **P1 Deploy** | `RT-OPS-1` | `evaluateDeploymentPreflight()` accepts raw `scanPassportLockInventory()` output with unresolved quarantine/conflicts on `STAGE_C_AUTHORISED_BACKFILL` due to `?? 0` fallbacks (`deploy-preflight-core.mjs`). | **`FAILED`** |
| **`AUD-3B11-1`** | **P1/P2 Compat** | `H-1` / `RT-IMP-1` | Live `2feb021` `adminReviewImpactRecord()` writes ISO string `reviewedAt`, failing with `DENIED:permission-denied` against `firestore.rules.stageA-expand` (blocks Stage A->B admin review & `ROLLBACK_HOSTING` recovery). | **`FAILED`** |
| **`AUD-3B11-3`** | **P2** | `RT-OPS-1` | `ROLLBACK_HOSTING` permits `completedStages` containing `STAGE_D_STRICT_RULES` without `ROLLBACK_TO_STAGE_A`; CLI lacks `--emit-config firebase.json` guard and rejects neither duplicate nor unknown flags. | **`OPEN`** |
| **`AUD-3B11-5`** | **P2** | `RT-IMP-1` | Within `±2m` window, `reviewHistory[last]` permits `-90s` client timestamp shift and extra unvalidated keys (`injectedKey`) due to missing `.keys().hasOnly(...)` whitelist (`reviewedAt == request.time` at parent remains strict). | **`OPEN`** |
| **`AUD-3B11-6`** | **P2** | `RT-PRIV-1` | `publicPassports/{num}/events` `allow list` returns orphaned events lacking backing private events (`PRIV_ghostEventList`), and `ftp://` URLs bypass Rules pattern. | **`OPEN`** |
| **`AUD-3B11-4`** | **P3** | `RT-MIG-1` | `DUPLICATE_LOCK_ID` safely quarantines all locks (`safeBackfillCandidates: 0`) but undercounts `summary.duplicateLocks` & `conflictingMappings` (`0`). | **`OPEN`** |
| **`AUD-3B11-7`** | **P3** | `RT_DOM_3` | `REJECTED` records with invalid whitespace `resourceId` increment `rejectedRecordCount` (`approvedOutcomeCount` & Net CSV remain `0`). | **`OPEN`** |

- **Authoritative Audit Authority:** [`PHASE_3B11_FINAL_INDEPENDENT_VERIFICATION_REPORT.md`](PHASE_3B11_FINAL_INDEPENDENT_VERIFICATION_REPORT.md) (`10` Phase 3B.11 deliverables under `docs/pilot/v1.0/phase-3/`).
- **Readiness Classifications:** Technical Deployment Readiness = **`B — CONDITIONALLY READY`**; Physical Pilot Readiness = **`C — NOT READY FOR PHYSICAL PILOT`**.


## Phase 3B.12 Remediation Addendum

> **Preservation Notice:** All Phase 3A–3B.11 rows and addenda above are preserved unaltered. Phase 3B.12 was a local-only remediation (`HEAD = 138c5c5`, live `2feb021` untouched, no commits or deployments).

| Audit ID | Sev. | Phase 3B.12 Remediation | Status |
| :---: | :---: | :--- | :---: |
| **`AUD-3B11-2`** | **P1** | Canonical fail-closed `validateInventoryReportForPreflight()` (no `?? 0`; nested/flat parity; zero-conflict gate); `detectRulesStageMarkers()` signup-bridge detection corrected. | **`FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION`** |
| **`AUD-3B11-1`** | **P1/P2** | Stage A legacy `impactRecords` branch for `2feb021` ISO `reviewedAt` (only when `latestReviewEventId` absent); Stage A public event `list` bridge retained; Emulator compatibility matrix passes. | **`FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION`** |
| **`AUD-3B11-3`** | **P2** | `validateStageSequence()` rollback state machine; strict `parsePreflightCliArgs()`; protected `--emit-config` destinations. | **`FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION`** |
| **`AUD-3B11-5`** | **P2** | Immutable `reviewEvents` (`reviewedAt == request.time`), `latestReviewEventId` anti-replay, exact 5-key `reviewHistory` entry. | **`FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION`** |
| **`AUD-3B11-6`** | **P2** | Backed-event `allow get` (existence + `passportId` + `eventHash`), Stage D admin-only `list`, `publicEventIds`, expanded scheme/URI patterns (Rules + client). | **`FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION`** |
| **`AUD-3B11-4`** | **P3** | Accurate duplicate/conflict counters; cross-resource-lock targets excluded from backfill (fail-closed). | **`FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION`** |
| **`AUD-3B11-7`** | **P3** | Not in Phase 3B.12 scope. | **`OPEN`** |

- **Verification (final runs):** typecheck exit 0; unit 113/113; build exit 0; `npm audit --omit=dev` 0 vulnerabilities; Emulator rules 28/28.
- **Authoritative report:** [`PHASE_3B12_FINAL_REMEDIATION_REPORT.md`](PHASE_3B12_FINAL_REMEDIATION_REPORT.md) (`8` Phase 3B.12 deliverables under `docs/pilot/v1.0/phase-3/`).
- **Readiness Classifications:** Local Engineering Remediation = **`COMPLETE`**; Technical Deployment Readiness = **`B — CONDITIONALLY READY`**; Physical Pilot Readiness = **`C — NOT READY FOR PHYSICAL PILOT`**.


## Phase 3B.13 Independent Verification Addendum

> **Preservation & Audit Notice:** All Phase 3A–3B.12 rows and addenda above are preserved unaltered. Phase 3B.13 was a strict read-only independent audit (`HEAD = 138c5c5`, live `2feb021` untouched, zero source/Rules/test/config edits). All six Phase 3B.11 remediations (`AUD-3B11-1`–`6`) were independently verified via unit tests (`113/113`), Firestore Emulator tests (`28/28`), and adversarial probes (`122` preflight + `7` planner + `11` Emulator probes), while uncovering four new findings (`AUD-3B13-1`–`4`) and preserving `AUD-3B11-7` as `OPEN`.

| Audit ID | Sev. | Area | Summary of Independently Verified Evidence | Status |
| :---: | :---: | :--- | :--- | :---: |
| **`AUD-3B11-2`** | **P1** | Backfill preflight | Confirmed fail-closed on all 31 adversarial inventory probes including exact Phase 3B.11 shape (`AUD-3B13-4` logged for P3 provenance). | **`VERIFIED`** |
| **`AUD-3B11-1`** | **P1/P2** | Stage A compatibility | Confirmed exact `2feb021` 2-doc `adminReviewImpactRecord()` batch (1st & 2nd review) ALLOWED on Stage A, DENIED on Stage D; legacy attacks DENIED. | **`VERIFIED`** |
| **`AUD-3B11-3`** | **P2** | Rollback & CLI | Confirmed rollback state machine, CLI flag rejection, and `--emit-config` destination guards (`57/57` probes). | **`VERIFIED`** |
| **`AUD-3B11-5`** | **P2** | Impact review integrity | Confirmed server-authoritative `reviewEvents` (`request.time`), anti-replay, strict 5-key history, and prefix immutability on Emulator. | **`VERIFIED`** |
| **`AUD-3B11-6`** | **P2** | Public events & URLs | Confirmed backed-event `allow get`, Stage D admin-only `list`, and expanded URL/URI scheme rejection on Emulator (`16/16` denied; hardware specs allowed). | **`VERIFIED`** |
| **`AUD-3B11-4`** | **P3** | Migration diagnostics | Confirmed accurate pre-exit counters and fail-closed cross-resource exclusion (`AUD-3B13-3` logged for P3 target-resource entry). | **`VERIFIED`** |
| **`AUD-3B11-7`** | **P3** | Impact eligibility | Preserved unchanged (outside Phase 3B.12 scope; non-blocking P3 counter nuance). | **`OPEN`** |
| **`AUD-3B13-1`** | **P2** | Stage detection | `detectRulesStageMarkers()` misclassifies truncated Stage D, mixed A+D, permissive non-REBIRTH file, and Stage D + catch-all (`4/18` detection probes failed). | **`OPEN`** |
| **`AUD-3B13-2`** | **P2 (Stage D Blocker)** | Legacy public timeline & lifecycle | Legacy `publicPassports` without `publicEventIds` render empty timeline on Stage D (Emulator-proven); `appendCustodyEvent()` drops prior legacy event IDs; `togglePassportVisibility()` PUBLIC -> PRIVATE cannot list `publicPassports/events` on Stage D. | **`OPEN`** |
| **`AUD-3B13-3`** | **P3** | Lock planner | Cross-resource mismatch target (`res-two`) is safely excluded from `readyToBackfill` (`[]`) but lacks a dedicated `PassportLockQuarantineItem` of its own. | **`OPEN`** |
| **`AUD-3B13-4`** | **P3** | Inventory validator | Accepts hand-crafted flat JSON without `status`/`plan`, raw scan missing `plan.quarantine`, and `COMPLETE_EMPTY` with `totalDocumentsScanned: 500`. | **`OPEN`** |

- **Authoritative Audit Report:** [`PHASE_3B13_FINAL_INDEPENDENT_VERIFICATION_REPORT.md`](PHASE_3B13_FINAL_INDEPENDENT_VERIFICATION_REPORT.md) (`10` Phase 3B.13 deliverables under `docs/pilot/v1.0/phase-3/`).
- **Classifications:** Phase 3B.12 Remediation Verification = **`PARTIALLY VERIFIED`**; Technical Deployment Readiness = **`B — CONDITIONALLY READY`**; Physical Pilot Readiness = **`C — NOT READY FOR PHYSICAL PILOT`**.
