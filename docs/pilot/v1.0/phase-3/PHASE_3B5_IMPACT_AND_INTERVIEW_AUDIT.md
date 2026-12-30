# REBIRTH OS — Phase 3B.5: Impact Integrity, Cohort Metrics & Interview Register Audit (Audits E & F)

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Inspected Files:** [`src/domain/impact.ts`](../../../../src/domain/impact.ts), [`src/services/impactService.ts`](../../../../src/services/impactService.ts), [`src/services/adminService.ts`](../../../../src/services/adminService.ts), [`src/features/impact/ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx), [`src/features/admin/AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx), [`src/services/interviewService.ts`](../../../../src/services/interviewService.ts), [`firebase/firestore.rules`](../../../../firebase/firestore.rules), [`tests/unit/impact.test.ts`](../../../../tests/unit/impact.test.ts), [`tests/unit/cohortMetrics.test.ts`](../../../../tests/unit/cohortMetrics.test.ts), [`tests/unit/interviewRegister.test.ts`](../../../../tests/unit/interviewRegister.test.ts).

---

## 1. Audit E — Impact Integrity & Cohort Reporting (`MET-01`, `MET-02`)

### Verified Safeguards
- **Approval Evidence & Integer Weight Gates:** `adminReviewImpactRecord()` (`adminService.ts` L334–425) and `firebase/firestore.rules` L634–646 strictly require non-self-approval (`request.auth.uid != resource.data.actorUid`), documentary `evidenceReference` (`>= 3` characters), positive integer `verifiedWeightGrams > 0`, and minimum rationale (`>= 5` chars before whitespace check). Verified in `impact.test.ts` (mocked service) and **Emulator Scenario L**.
- **Creation Validation:** `createImpactRecord()` (`impactService.ts` L29–38) and Rules (`L591–600`) enforce positive integer `measuredWeightGrams` (when non-null), non-negative `economicValueMinor`, and initial `reviewStatus == 'PENDING_REVIEW'`.
- **Sample vs. Aggregate Distinction (`AdminOverviewPage`):** `AdminOverviewPage` explicitly labels top KPI cards `"Loaded sample: X (cap 50)"` separately from `adminGetCohortMetrics()`, displays `"Unavailable"` when `safeCount()` returns `null` rather than silent `0`, and relies strictly on single-field auto-indexed `getCountFromServer()` queries (Spark-compatible; no extra composite indexes needed).
- **Org Scope Isolation:** `impactRecords` reads require `isOwnerOrOrgMember(actorUid, organisationId)` (`L582`); only `isPlatformAdmin()` passes `getCountFromServer()` cohort counts across collections.

### Identified Impact & Metrics Findings (`E-1` – `E-2`)

#### Finding `E-1` (`P1` / `P2` — Documentation Contradiction + Accounting Defect): Net CSV Fails to Deduplicate and Exports Unapproved Drafts; `aggregateImpactRecords` Deduplicates Before Filtering `REJECTED`
1. **False Claim in `PHASE_3B_IMPACT_MEASUREMENT_REMEDIATION.md`:** That report states `ImpactAnalyticsPage` implemented *"clean Net CSV (`deduplicateImpactRecords(eligible)`) vs Full Audit CSV"*. Actual inspection of [`src/features/impact/ImpactAnalyticsPage.tsx` L144–148](../../../../src/features/impact/ImpactAnalyticsPage.tsx#L144-L148) shows:
   ```ts
   const exportSource = includeRejected
     ? records
     : records.filter((r) => r.reviewStatus !== 'REJECTED');
   ```
   **`deduplicateImpactRecords()` is NEVER called in `handleExportCsv()`!** Net CSV exports duplicate records for the same `resourceId` (e.g., an earlier `RECORDED` entry alongside a later `INDEPENDENTLY_VERIFIED` entry) AND still includes `PENDING_REVIEW` / `CORRECTION_REQUESTED` drafts alongside `APPROVED` outcomes.
2. **Aggregation Ordering Bug (`src/domain/impact.ts` L65–90):** `aggregateImpactRecords()` calls `deduplicateImpactRecords(records)` **first**, and skips `r.reviewStatus === 'REJECTED'` **afterwards**. If Asset A has a valid `ATTESTED` record (`imp-1`) and an erroneous duplicate submission (`imp-2`, same tier `ATTESTED`, newer `createdAt`) that an admin marks `REJECTED`, `deduplicateImpactRecords()` picks `imp-2` and discards `imp-1`, causing `aggregateImpactRecords()` to **drop the valid asset completely** (`totalDocumentedOutcomes` understated by 1). Filtering `REJECTED` before deduplication avoids masking valid records.
3. **CSV Value Risk (`ImpactAnalyticsPage.tsx` L158, L165):** Although `buildCsvContent()` escapes formula prefixes (`escapeCsvCell`), raw `listImpactRecords` / `export` has a hardcoded `pageSize = 50` cap (`impactService.ts` L89), so orgs with >50 records silently truncate CSV exports.

#### Finding `E-2` (`P2` — Aggregate Semantics Inflation): `adminGetCohortMetrics()` Overcounts Expired Partners & Duplicate Docs
- **Inspected Code:** [`src/services/adminService.ts` L660–710](../../../../src/services/adminService.ts).
- **Flaws:**
  1. `verifiedPartners` counts `where('verificationStatus', '==', 'VERIFIED')` **without** filtering `verificationExpiresAt > now` (`listVerifiedPartners()` in `partnerService.ts` checks runtime expiry, so `AdminOverviewPage` can show `VERIFIED` partners that are actually expired and ineligible for matching).
  2. `totalAssessments` (`collection('assessments')`) and `approvedImpactRecords` (`reviewStatus == 'APPROVED'`) are raw Firestore document counts, not distinct `resourceId` counts — multiple re-assessments or multiple approved records for one device increment the `"Assessed Resources (Target 100)"` and `"Approved Outcomes (Target 50)"` counters!

---

## 2. Audit F — Stakeholder Interview Register (`MET-03`)

### Verified Safeguards
- **Strict Admin Isolation:** [`firebase/firestore.rules` L709–717](../../../../firebase/firestore.rules#L709-L717) enforces `allow read: if isPlatformAdmin();`, `allow create, update: if isPlatformAdmin() && ...`, `allow delete: if isSuperAdmin();`. Ordinary users and org admins are completely blocked (**verified in Emulator Scenario M**).
- **Mandatory Anonymisation Confirmation in Rules:** `request.resource.data.anonymisedConfirmed == true` is verified at the Rules boundary (**Scenario M** rejects `anonymisedConfirmed: false`).
- **Zero Fabricated Records:** Repository contains `0` seeded interview docs; `AdminInterviewsPage` renders `"No stakeholder interviews logged yet — 0 / 33 interviews recorded"` (`AdminPages.tsx` L1636–1640) and queries `completedInterviews` via `adminGetCohortMetrics()`.
- **Index Compatibility:** Single-field `orderBy('interviewDate', 'desc')` requires no new composite index.

### Identified Interview Register Findings (`F-1`)

#### Finding `F-1` (`P2` — Rules & Text Guard Limitations)
1. **Unbounded Rules Schema (`firestore.rules` L711–715):** `stakeholderInterviews` rules omit `keys().hasOnly(...)` whitelist and omit `recordedByUid == request.auth.uid`, allowing a `PLATFORM_ADMIN` calling the Firestore SDK directly to attach extra PII fields (e.g., `intervieweePhone`, `intervieweeName`, `email`) while still passing `anonymisedConfirmed == true`.
2. **Whitespace `referenceId` (`L714`):** `referenceId.size() >= 3` permits `"   "`.
3. **Client-Side Name Detection Gap (`interviewService.ts` L41–44):** `detectPublicPiiIndicators()` detects emails, phones, coordinates, and street keywords, **but cannot detect plain personal names** (e.g., `"Spoke with Malam Lawal in market"`). Safe usage therefore still depends on operator discipline.
