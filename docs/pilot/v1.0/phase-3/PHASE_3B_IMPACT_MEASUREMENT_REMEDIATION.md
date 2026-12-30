# REBIRTH OS — Phase 3B: Impact Measurement Integrity Remediation (`MET-01`, `MET-02`)

**Status:** **CLOSED (Local Code, Rules & Tests Verified; Not Yet Deployed)**

## 1. MET-01 — Evidence, Weight Integrity & CSV Separation
- **Service & UI Mass Validation (`src/services/impactService.ts`, `src/features/impact/ImpactAnalyticsPage.tsx`):** Enforced positive whole-number integer checks (`Number.isInteger(...) && > 0`) for `measuredWeightGrams` and non-negative integer check for `economicValueMinor`.
- **Approval Evidence Prerequisite (`src/services/adminService.ts`, `firebase/firestore.rules`):** `adminReviewImpactRecord()` and `impactRecords` `allow update` Rules require non-empty `evidenceReference` (`>= 3` characters), positive integer `verifiedWeightGrams > 0`, independent reviewer (`actorUid != reviewerUid`), `>= 5`-char `reviewRationale`, and monotonic `reviewHistory` for any `APPROVED` / `INDEPENDENTLY_VERIFIED` decision.
- **CSV Export Hygiene (`src/features/impact/ImpactAnalyticsPage.tsx`):** Added `reviewStatus`, `reviewedByUid`, `reviewedAt`, and `reviewRationale` columns; provided separate **Export Net CSV** (excluding `REJECTED` records via `deduplicateImpactRecords(eligible)`) and **Export Full Audit CSV** buttons.

## 2. MET-02 — Server-Side Cohort Metrics Rollup (`src/services/adminService.ts`, `src/features/admin/AdminPages.tsx`)
- Added `adminGetCohortMetrics()` using Spark-compatible `getCountFromServer()` queries across `users`, `organisations`, `partners`, `resources`, `assessments`, `passports`, `impactRecords`, `disputes`, and `stakeholderInterviews`.
- Upgraded `AdminOverviewPage` to clearly separate **Platform Aggregate Counts** (with explicit `"Unavailable"` fallback when a query returns `null`) from the `cap 50` loaded preview samples, and display live Dutse / Jigawa planning progress (`verifiedOrganisations / 5`, `verifiedPartners / 3`, `totalAssessments / 100`, `approvedImpactRecords / 50`, `completedInterviews / 33`) plus exception queues (`Pending`, `Rejected`, `Disputed`, `Unrecoverable`, `Open Disputes`).

## 3. Verification
- `tests/unit/impact.test.ts`: **7/7 passing**.
- `tests/unit/cohortMetrics.test.ts`: **2/2 passing** (accurate aggregate counts + non-silent `null` fallback on query error).
- `npm run test:rules` Scenario L: Verified Rules reject `APPROVED` without evidence (`>= 3` chars) or `verifiedWeightGrams > 0`, reject self-approval, and reject `reviewHistory` truncation.
