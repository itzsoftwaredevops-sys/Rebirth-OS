# REBIRTH OS — Phase 3A Workstream F: Pilot Metrics & Evidence Readiness Audit

**Audit Date (UTC):** `2026-12-12T13:05Z`  
**Overall Workstream Status:** **`PARTIALLY VERIFIED`**  
**Current Pilot Traction (`2026-12-12`):** **`0` participating organisations, `0` verified partners, `0` assessed pilot assets, `0` documented recovery outcomes, `0` kg diverted, `0` claimed CO2e savings** *(Planning targets are validation goals only).*

---

## 1. Accounting Integrity Checks (`src/domain/impact.ts`, `src/features/impact/ImpactAnalyticsPage.tsx`, `src/features/admin/AdminPages.tsx`)

| Metric Governance Rule | Verified Code Evidence | Status | Finding / Gap |
| :--- | :--- | :---: | :--- |
| **Registered assets NOT auto-counted as recovered** | `aggregateImpactRecords()` reads only `impactRecords` (`src/domain/impact.ts` L65–120), deduplicating by `resourceId` (`L34–63`) and excluding `REJECTED` (`L87–90`). | **`VERIFIED`** | Registration (`resources`) and listing (`listings`) never enter recovery counts. |
| **Three verification tiers kept distinct** | `ImpactSummary` outputs `verifiedOutcomeCount`, `attestedOutcomeCount`, `recordedOutcomeCount` separately (`impact.ts` L101–108), rendered distinctly in `ImpactAnalyticsPage.tsx` L190–194. | **`VERIFIED`** | Supported by `tests/unit/impact.test.ts` (`4/4` pass). |
| **Estimated vs Measured vs Verified mass kept distinct** | Separate fields & UI cards for `estimatedWeightGrams`, `measuredWeightGrams`, and `verifiedWeightGrams` (`ImpactAnalyticsPage.tsx` L196–223). | **`VERIFIED`** | No cross-tier weight conflation. |
| **Zero uncalibrated CO2e / carbon claims** | Zero CO2e multipliers exist anywhere in `src/domain/impact.ts` or UI; `IMPACT_METHODOLOGY_VERSION = '1.0.0'` explicitly excludes CO2e claims (`IMPACT_MEASUREMENT_FRAMEWORK.md` §3). | **`VERIFIED`** | Compliant with non-fabrication mandate. |
| **Recovery outcomes require supporting evidence** | `AdminImpactReviewPage` enforces `>= 5` char rationale before `APPROVED` (`adminService.ts` L304); **however**, `ImpactAnalyticsPage.tsx` L103–106 & L308–316 allow saving new `impactRecords` with `evidenceReference: null` and `measuredWeightGrams: null` (`createImpactRecord` L40–44), and `handleExportCsv` (`L128–160`) exports all `records` without filtering `REJECTED` rows or outputting a `reviewStatus` column! | **`PARTIALLY VERIFIED`** (**`MET-01`**, P1/P2) | Require non-empty `evidenceReference` on recovery outcome submission (or clearly block `APPROVED` without measured weight + evidence ref) and add `reviewStatus` to CSV exports. |
| **Failed / disputed / incomplete reporting** | Individual views show `rejectedRecordCount`, `DISPUTED` passport events, and `UNRECOVERABLE` / `CANCELLED` lifecycle states; **however**, `AdminOverviewPage` (`AdminPages.tsx` L57–94) queries only first `limit(50)` of users/orgs/partners/passports without aggregating cohort-wide `assessments` (`100` target), deduplicated `impactRecords` (`50` target), or `UNRECOVERABLE`/`DISPUTED`/`REJECTED` failure totals! | **`PARTIALLY VERIFIED`** (**`MET-02`**, P2) | Add a cohort KPI summary / admin CSV export (covering verified orgs, valid verified partners, distinct assessed assets, deduplicated recovery outcomes by tier, and `UNRECOVERABLE`/`DISPUTED`/`REJECTED` exception counts) in Phase 3B without lifting Spark read budgets. |

---

## 2. Measurement Readiness Across the Five Pilot Planning Targets

| Pilot Target | Planning Goal | Platform & Process Measurement Readiness | Minimum Evidence Required for Credible Sign-Off |
| :--- | :---: | :--- | :--- |
| **Participating organisations** | **5** | **`PARTIALLY VERIFIED`:** Queryable via `/admin/organisations` (`VERIFIED` filter), **but** must manually verify `>= 1` non-test registered `resources` per org (`PILOT_SUCCESS_METRICS.md` §1) and exclude test accounts. | Approved org doc ID + signed Pilot Participation Agreement + `>= 1` non-test resource ID. |
| **Verified recovery partners** | **3** | **`PARTIALLY VERIFIED`:** Queryable via `/admin/partners` (`VERIFIED` + future `verificationExpiresAt`), gated by offline Workstream B vetting. | Completed Stage 1–5 offline due-diligence dossier + `VERIFIED` record. |
| **Assessed EEE assets** | **100** | **`PARTIALLY VERIFIED`:** Saved in `assessments` (`rulesVersion: 1.0.0`), **but** `/admin` currently has no platform-wide deduplicated `assessments` counter (`MET-02`). | Distinct non-test `resourceId` linked to a valid `assessments/{id}` doc (`evidenceCompleteness` logged). |
| **Documented recovery outcomes** | **50** | **`PARTIALLY VERIFIED`:** Deduplicated in `aggregateImpactRecords()`, separated by tier, **but** cohort roll-up across orgs & `evidenceReference` creation validation need closing (`MET-01`, `MET-02`). | Deduplicated `resourceId`, non-null `evidenceReference`, `measuredWeightGrams` (for mass outcomes), and explicit tier tag (`RECORDED` / `ATTESTED` / `INDEPENDENTLY_VERIFIED`). |
| **Stakeholder discovery interviews** | **33** | **`NOT VERIFIED`:** Research activity lives outside app; zero interview protocol/log repository or anonymized summary register exists yet (`MET-03`). | Anonymized offline Interview Log (date, stakeholder role, geography, summary, consent confirmed — **zero raw PII committed to git**). |
