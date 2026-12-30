# REBIRTH OS — Phase 3B.6: Impact Reporting, Net CSV & Cohort Metrics Remediation (`E-1`, `E-2`, `F-1`)

**Date (UTC):** `2026-12-12T14:40Z`  
**Findings Covered:** `E-1` (`MET-01` — **P1**), `E-2` (`MET-02` — **P2**), `F-1` (`MET-03` — **P2**), and error sanitization (`F04-6`)  
**Target Environment:** Local working tree on `main` (`HEAD = 138c5c5747fe3b35d01a30861aba945d3dd9d3a3`)

---

## 1. Root Cause Summary (from Phase 3B.5)

1. **`E-1` (Net CSV & `REJECTED` Precedence Bug):** [`ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx) did not call `deduplicateImpactRecords()` when generating Net Verified CSV exports and leaked unapproved `PENDING_REVIEW` drafts; [`src/domain/impact.ts`](../../../../src/domain/impact.ts) deduplicated records *before* filtering `REJECTED` records, letting a newer rejected draft eclipse an older valid record.
2. **`E-2` (Cohort Metric Inflation):** [`adminService.ts`](../../../../src/services/adminService.ts#L657-L713) `adminGetCohortMetrics()` counted expired `VERIFIED` partners (`verificationExpiresAt` in the past) as actively verified and counted raw duplicate assessment/impact documents instead of bounded distinct `resourceId` metrics.
3. **`F-1` (`stakeholderInterviews` Schema Tightening):** Rules omitted field whitelisting and `recordedByUid` binding.
4. **`G-3` / `F04-6` (Error Sanitization):** `ImpactAnalyticsPage` and `AdminInterviewsPage` exposed unmasked error messages on failures.

---

## 2. Implemented Remediation

### A. Domain & Net CSV Export Integrity ([`src/domain/impact.ts`](../../../../src/domain/impact.ts#L11-L100), [`src/features/impact/ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx#L40-L155))
- Updated `deduplicateImpactRecords()` / `aggregateImpactRecords()` so `REJECTED` records are excluded **before** latest-per-key deduplication (`E-1`), and added explicit `approvedOutcomeCount` to `ImpactSummary`.
- Exported `selectNetExportImpactRecords(records)` in [`src/domain/impact.ts`](../../../../src/domain/impact.ts#L70), which deduplicates and strictly admits only `reviewStatus === 'APPROVED'` records with `evidenceReference.trim().length >= 3`.
- Updated [`ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx#L149) to feed `selectNetExportImpactRecords(records)` into the **Net Verified CSV** download while keeping the full Audit Ledger CSV complete and transparent, and applied [`sanitizeFirestoreError()`](../../../../src/domain/privacy.ts#L91).

### B. Bounded Cohort Metrics & Partner Expiry Separation ([`src/services/adminService.ts`](../../../../src/services/adminService.ts#L657-L713), [`src/features/admin/AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx))
- Updated `CohortMetricsSummary` and `adminGetCohortMetrics()` in [`adminService.ts`](../../../../src/services/adminService.ts#L657-L713) to:
  - Separate **Active Verified Partners** (`verificationExpiresAt` future or null) from **Expired Verified Partners** (`verificationExpiresAt` past).
  - Compute distinct `distinctAssessedResources` and `distinctApprovedOutcomes` (up to `maxScan` bounded sample) alongside aggregate server counts (`attestedImpactRecords`, `independentlyVerifiedImpactRecords`).
- Updated `AdminOverviewPage` and `AdminInterviewsPage` in [`AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx) to display bounded cohort cards accurately and handle errors via `sanitizeFirestoreError()`.

---

## 3. Verification Evidence

- [`tests/unit/impact.test.ts`](../../../../tests/unit/impact.test.ts): **`9/9`** tests passed (`selectNetExportImpactRecords` excludes `REJECTED` & `PENDING_REVIEW`, enforces evidence length `>= 3`, deduplicates; older valid record survives newer `REJECTED` draft).
- [`tests/unit/cohortMetrics.test.ts`](../../../../tests/unit/cohortMetrics.test.ts): **`2/2`** tests passed (verifies partner expiry separation, distinct counts, and `null` error fallback).
- [`tests/unit/interviewRegister.test.ts`](../../../../tests/unit/interviewRegister.test.ts): **`3/3`** tests passed; Firestore Emulator Scenario M confirms `stakeholderInterviews` strict whitelist & `recordedByUid`.

---

## 4. Status

- **`E-1` (`MET-01`), `E-2` (`MET-02`), `F-1` (`MET-03`):** **`CLOSED (Local Verified)`**. *(Operational milestone of completing `33` real interviews remains ongoing pilot work starting at `0 / 33`.)*
