# REBIRTH OS — Phase 3B.8: Impact Evidence Integrity & Aggregation Consistency (`ADV-7a`, `ADV-7b`, `DOM-P8`)

**Date (UTC):** `2026-12-12T18:30Z`  
**Findings Covered:** `ADV-7a` (**P2**), `ADV-7b` (**P2**), `DOM-P8` (**P2**) · Linked Canonical Finding: `MET-01`

---

## 1. Impact Evidence Integrity Hardening (`ADV-7a`, `ADV-7b` — [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L701))

1. **`ADV-7b` (Blocked Pre-Verified Unweighed Creation):** Removed the outer `isPlatformAdmin() ||` bypass on `impactRecords` `allow create` `verificationLevel`. All creates—including admins—must start in `RECORDED` or authorised `ATTESTED` with `verifiedWeightGrams == null`, `reviewStatus == 'PENDING_REVIEW'`, `reviewedByUid == null`, and empty/omitted `reviewHistory` (`size() == 0`). Independent verification (`INDEPENDENTLY_VERIFIED`) now occurs exclusively through the auditable review transaction (`allow update` with non-self-approval).
2. **`ADV-7a` (Locked `evidenceReference` & Validated Resulting Document):** Inside `impactRecords` `allow update`:
   - Locked `request.resource.data.get('evidenceReference', null) == resource.data.get('evidenceReference', null)` so approvals cannot clear or swap evidence mid-review.
   - Validated `hasTrimmedMin(request.resource.data.evidenceReference, 3)` on the **resulting** document, required `request.resource.data.verificationLevel != 'INDEPENDENTLY_VERIFIED' || request.resource.data.reviewStatus == 'APPROVED'`, and matched trailing `reviewHistory[size - 1].verifiedWeightGrams == request.resource.data.verifiedWeightGrams`.

*(Mirrored identically in [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand).)*

---

## 2. Shared Aggregation & Export Eligibility (`DOM-P8` — [`src/domain/impact.ts`](../../../../src/domain/impact.ts), [`ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx))

1. Created single shared domain predicate [`isNetEligibleImpactRecord()`](../../../../src/domain/impact.ts) requiring:
   - Not `REJECTED`, `PENDING_REVIEW`, or `CORRECTION_REQUESTED`.
   - `reviewStatus === 'APPROVED'` (or legacy `!reviewStatus && verificationLevel === 'INDEPENDENTLY_VERIFIED'`).
   - Non-whitespace `evidenceReference` (`>= 3` chars).
   - Positive weight (`(verifiedWeightGrams ?? measuredWeightGrams ?? 0) > 0`).
2. Unified [`selectNetEligibleImpactRecords()`](../../../../src/domain/impact.ts) and [`selectNetExportImpactRecords()`](../../../../src/domain/impact.ts) to filter first and deduplicate by `resourceId`.
3. Updated [`aggregateImpactRecords()`](../../../../src/domain/impact.ts) to compute `approvedOutcomeCount`, `totalVerifiedWeightGrams`, `netCountsByOutcome`, and `netEconomicValueByCurrencyMinor` directly from `selectNetEligibleImpactRecords(records)`, AND updated `deduplicateImpactRecords()` priority ranking so Net-eligible approved records ALWAYS outrank unapproved/incomplete drafts of equal or lower tier (`DOM-P8` eliminated). Removed unused `rejectedResources` Set.
4. Updated [`ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx) chart and summary card to display **Net Approved Outcomes** (`summary.approvedOutcomeCount`, `summary.netCountsByOutcome`) alongside Full Audit Ledger status counts.

---

## 3. Verification Evidence

- **Emulator Scenario L ([`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts)):** Proves approving while clearing `evidenceReference: ''` or `'   '`, verifying with `PENDING_REVIEW`, and admin direct `create` in `INDEPENDENTLY_VERIFIED` all fail (`PERMISSION_DENIED`), while legitimate independent review succeeds.
- **Unit suite ([`tests/unit/impact.test.ts`](../../../../tests/unit/impact.test.ts)):** `10/10` passed verifying all 9 `DOM-P8` regression scenarios and exact `aggregateImpactRecords()` / `selectNetExportImpactRecords()` parity.

**Status:** **`FIXED LOCALLY`** (pending independent verification prior to deployment).
