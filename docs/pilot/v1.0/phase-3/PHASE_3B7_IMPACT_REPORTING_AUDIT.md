# REBIRTH OS — Phase 3B.7: Impact Reporting, Net CSV & Cohort Metrics Audit

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Findings Audited:** `E-1` (`MET-01`), `E-2` (`MET-02`), and domain edge cases (`DOM_P8`)

---

## 1. Net CSV vs Full Audit CSV Integrity (`E-1` / `MET-01`)

### Verified Improvements
- [`selectNetExportImpactRecords()`](../../../../src/domain/impact.ts#L70-L82) is wired directly into [`ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx#L149-L152).
- Net CSV excludes `REJECTED`, `PENDING_REVIEW`, `CORRECTION_REQUESTED`, and records with `evidenceReference.trim().length < 3`, then deduplicates by `resourceId` (highest `verificationLevel`, newest `createdAt` tie-break).
- Full Audit CSV exports the unfiltered `records` array with `reviewStatus`, `reviewedByUid`, `reviewedAt`, and `reviewRationale` columns preserved.
- [`aggregateImpactRecords()`](../../../../src/domain/impact.ts#L84-L170) filters out `REJECTED` records *before* calling `deduplicateImpactRecords()`, preventing a newer rejected draft from hiding an older valid record.

### Residual Domain Defect Empirically Reproduced (`DOM_P8`)
- **Dashboard Aggregation vs Net CSV Divergence:** Tested via adversarial dataset `[ { id: 'i-old-approved', verificationLevel: 'ATTESTED', reviewStatus: 'APPROVED', verifiedWeightGrams: 1000, createdAt: '2026-12-01' }, { id: 'i-new-pending', verificationLevel: 'ATTESTED', reviewStatus: 'PENDING_REVIEW', verifiedWeightGrams: null, createdAt: '2026-12-02' } ]`:
  - `selectNetExportImpactRecords()` returned `["i-old-approved"]` (correct).
  - `aggregateImpactRecords()` returned `{"aggApproved": 0, "aggPending": 1}` (incorrectly eclipsed an older `APPROVED` record with a newer `PENDING_REVIEW` draft of the same `ATTESTED` tier because `deduplicateImpactRecords()` ignores `reviewStatus` ranking).
- **Additional Minor Notes:**
  - `rejectedResources` `Set` declared at [`src/domain/impact.ts`](../../../../src/domain/impact.ts#L85) is populated but never read.
  - Legacy fallback `(!r.reviewStatus && r.verificationLevel === 'INDEPENDENTLY_VERIFIED')` in `selectNetExportImpactRecords()` does not check `(r.verifiedWeightGrams ?? 0) > 0`.

---

## 2. Cohort Aggregate Metrics & Partner Expiry (`E-2` / `MET-02`)

### Verified Improvements
- [`adminGetCohortMetrics()`](../../../../src/services/adminService.ts#L713-L823) runs `19` server-side `getCountFromServer()` queries via `safeCount()` (returning `null` on failure rather than misleading `0`), explicitly separates **Active Verified Partners** (`typeof expiresAt === 'string' && expiresAt > nowIso`) from **Expired Verified Partners**, and bounds distinct `resourceId` scans for assessments and approved outcomes (`limit(500)` with `assessmentsSampleCapped` / `approvedOutcomesSampleCapped` flags).
- Registered assets, distinct assessed resources, passports, independently verified passports, attested impact records, independently verified impact records, approved outcomes, and rejected impact records are kept distinct.

### Minor Operational & Documentation Observations
- **Documentation Discrepancy (Not a Code Bug):** [`PHASE_3B6_IMPACT_REPORTING_REMEDIATION.md`](PHASE_3B6_IMPACT_REPORTING_REMEDIATION.md) L27 stated `verificationExpiresAt` null counts as Active; actual [`adminService.ts`](../../../../src/services/adminService.ts#L783-L787) code safely treats `null` as **Expired** (`expired += 1`).
- **Missing Sample-Cap Flag for Partners Scan:** `partners` scan at [`adminService.ts`](../../../../src/services/adminService.ts#L766-L768) uses `limit(200)` without surfacing a `partnersSampleCapped` boolean if verified partners ever exceed `200`.
- **Note on Empty Datasets & All-Mock Unit Suite:** `cohortMetrics.test.ts` (`2` tests) runs exclusively with mocked Firestore responses; index availability on multi-field `where` queries (`assessments`, `impactRecords`, `partners`) relies on existing `firestore.indexes.json` single/composite indexes in production.
