# REBIRTH OS — Phase 3B.5: Final Independent Verification & Deployment Readiness Report

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Repository / Branch / `HEAD`:** `<repo-root>` · `main` · `138c5c5747fe3b35d01a30861aba945d3dd9d3a3` (`138c5c5`)  
**Live Baseline:** `2feb021b41c02c3e832112eb8378da95ab65c7e8` (`https://rebirth-os.web.app`, project `rebirth-os`, Spark `$0/month`)  
**Audited Scope:** Local uncommitted Phase 3B edits (`22` modified tracked files, `+2023/-194`; `7` untracked directories/files)

---

## 1. Executive Gate Decision

### **Gate Classification: `C — NOT READY; MATERIAL BLOCKERS REMAIN`**

1. **Technical Deployment Readiness:** **`C — NOT READY`** — Although all local builds and automated test suites currently exit `0`, adversarial audit uncovered **unresolved P1/P2 Rules bypasses, a breaking organisation passport issuance bug, Net CSV integrity defects, documentation mismatches, and asymmetric Rules↔Hosting deployment/rollback breakage** against `2feb021`.
2. **Physical Pilot Operations Readiness:** **`C — NOT READY`** — External P0 blockers (`LEG-01` Nigerian counsel sign-off, `LEG-02` approved Privacy/Terms, `PAR-01` offline partner due diligence, `GOV-01` executed agreements) and P1 App Check telemetry gates (`APP-01`, `APP-02`) remain **OPEN**.

---

## 2. Prioritized Technical Pre-Deployment Blockers (Must Remediate Before Deployment)

| ID | Priority | Defect Summary | Authoritative Location |
| :---: | :---: | :--- | :--- |
| **C-4** | **P1** | `passports` create rule (`L307`) requires `ownerUid == request.auth.uid`, breaking passport issuance by non-creator org admins/partners (`passportService.ts` L143 sets `resource.ownerUid`). Also lacks `organisationId == resource.organisationId` match and legacy-passport backfill check. | [`firebase/firestore.rules` L306–317](../../../../firebase/firestore.rules#L306-L317), [`src/services/passportService.ts` L143](../../../../src/services/passportService.ts#L143) |
| **C-6** | **P1** | `impactRecords` create rule (`L587–590`) checks only `exists(passport)` and `exists(resource)` independently — any user can bind an impact record to another org's `passportId` (exposed via `publicPassports`) and mismatched `resourceId`. | [`firebase/firestore.rules` L587–590](../../../../firebase/firestore.rules#L587-L590) |
| **B-1 / B-3** | **P1** | `users/{uid}` create (`L121–123`) makes policy acceptance optional, allowing direct SDK creation of `ACTIVE` users with zero acceptance; `users/{uid}` update (`L146`) allows deleting `termsAcceptedAt` via `deleteField()`. | [`firebase/firestore.rules` L121–150](../../../../firebase/firestore.rules#L121-L150) |
| **E-1** | **P1 / P2** | `ImpactAnalyticsPage.tsx` (`L144–148`) Net CSV **omits `deduplicateImpactRecords()`** (contradicting `PHASE_3B_IMPACT_MEASUREMENT_REMEDIATION.md`) and includes unapproved drafts; `aggregateImpactRecords()` (`src/domain/impact.ts` L65–90) deduplicates before filtering `REJECTED`. | [`src/features/impact/ImpactAnalyticsPage.tsx` L144–148](../../../../src/features/impact/ImpactAnalyticsPage.tsx#L144-L148), [`src/domain/impact.ts` L65–90](../../../../src/domain/impact.ts#L65-L90) |
| **H-1** | **P1** | Sequential Rules-then-Hosting deploy breaks live `2feb021` `issuePassportForResource()` (no `resourcePassportLocks` write in `2feb021`), and coupled rollback is required. Must use a 2-phase expand-contract Rules rollout or an explicit coupled maintenance window + legacy lock check. | [`firebase/firestore.rules` L311–313](../../../../firebase/firestore.rules#L311-L313) |
| **C-1 / C-2 / C-3 / C-5 / F-1** | **P2** | Direct SDK gaps: whitespace `"     "` reasons pass `size() >= 5`; `isPlatformAdmin()` bypasses lifecycle/immutable checks on `resources`/`passports`; `reviewHistory` omits entry schema/author checks; `publicPassports` parent omits `currentStatus` parity; `stakeholderInterviews` lacks `hasOnly` whitelist & `.trim()`. | [`firebase/firestore.rules`](../../../../firebase/firestore.rules) |
| **D-1 / D-2 / E-2 / G-1–G-3** | **P2** | `getPublicPassportByNumber()` (`L288–329`) omits read-time sanitization claimed by `PILOT_CHARTER.md`; `privacy.ts` regex misses Nigerian address keywords & personal names; `adminGetCohortMetrics()` counts expired `VERIFIED` partners & raw duplicate assessment/impact docs; `sanitizeFirestoreError()` missing outside `PassportDetailPage`. | [`src/services/passportService.ts` L288–329](../../../../src/services/passportService.ts#L288-L329), [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts), [`src/services/adminService.ts`](../../../../src/services/adminService.ts) |

---

## 3. Recommended Pre-Deployment Action Plan (Phase 3B.6 Patch)
1. **Fix `C-4`, `C-6`, `B-1`/`B-3`, `C-1`, `C-3`, `C-5`, `F-1` in `firebase/firestore.rules`** + align `B-3` timestamp strategy in `authService.ts` (`firstAcceptedAt` / `termsAcceptedAt` immutable vs `latestPolicyAcceptedAt`).
2. **Fix `E-1` & `D-1`** (`deduplicateImpactRecords` + approved-vs-net filtering in `ImpactAnalyticsPage.tsx`, filter `REJECTED` before deduplication in `impact.ts`, apply `sanitizePublicResourceTitle`/`sanitizePublicLocation` on read in `getPublicPassportByNumber()`, filter active `verificationExpiresAt` in cohort partner counts, propagate `sanitizeFirestoreError` in `ResourceDetailPage.tsx` / `ImpactAnalyticsPage.tsx`).
3. **Add Missing Emulator & Unit Regression Tests** covering every currently untested exploit path listed in `PHASE_3B5_TEST_ASSURANCE_REPORT.md` §3.
4. **Update Stale Status Claims (`G-1`–`G-3`)** and choose explicit deployment strategy (**2-phase expand-contract** vs **coupled maintenance window**).
5. **Keep External Gates (`LEG-01`, `LEG-02`, `PAR-01`, `GOV-01`, `APP-01`, `APP-02`) OPEN** until completed outside engineering.

---

## 4. Boundary Compliance Confirmation (Section 14)
During Phase 3B.5:
- Zero application source files, Firestore Rules, `firestore.indexes.json`, `firebase.json`, `package.json`, `.env.local`, or tests were edited.
- Zero Git commits, Git pushes, Firebase Hosting/Rules/index deployments, App Check enforcement changes, or production database writes occurred.
- Zero secrets were printed or written into reports.
- All local uncommitted Phase 3B edits remain intact.

**Audit Reports Created (`docs/pilot/v1.0/phase-3/`):**
- [`PHASE_3B5_CANONICAL_FINDING_VERIFICATION.md`](PHASE_3B5_CANONICAL_FINDING_VERIFICATION.md)
- [`PHASE_3B5_TERMS_ACCEPTANCE_SECURITY_AUDIT.md`](PHASE_3B5_TERMS_ACCEPTANCE_SECURITY_AUDIT.md)
- [`PHASE_3B5_FIRESTORE_RULES_ADVERSARIAL_AUDIT.md`](PHASE_3B5_FIRESTORE_RULES_ADVERSARIAL_AUDIT.md)
- [`PHASE_3B5_PASSPORT_UNIQUENESS_AUDIT.md`](PHASE_3B5_PASSPORT_UNIQUENESS_AUDIT.md)
- [`PHASE_3B5_PUBLIC_PRIVACY_AUDIT.md`](PHASE_3B5_PUBLIC_PRIVACY_AUDIT.md)
- [`PHASE_3B5_IMPACT_AND_INTERVIEW_AUDIT.md`](PHASE_3B5_IMPACT_AND_INTERVIEW_AUDIT.md)
- [`PHASE_3B5_GOVERNANCE_AND_LEGAL_DRAFT_AUDIT.md`](PHASE_3B5_GOVERNANCE_AND_LEGAL_DRAFT_AUDIT.md)
- [`PHASE_3B5_PRODUCTION_COMPATIBILITY_AND_ROLLBACK_AUDIT.md`](PHASE_3B5_PRODUCTION_COMPATIBILITY_AND_ROLLBACK_AUDIT.md)
- [`PHASE_3B5_TEST_ASSURANCE_REPORT.md`](PHASE_3B5_TEST_ASSURANCE_REPORT.md)
- [`PHASE_3B5_FINAL_DEPLOYMENT_READINESS_REPORT.md`](PHASE_3B5_FINAL_DEPLOYMENT_READINESS_REPORT.md)
