# REBIRTH OS — Phase 3B.11: Net Impact Eligibility Audit (`RT_DOM_3`)

**Audit Date (UTC):** `2026-12-12T21:40Z`  
**Inspected Files:** [`src/domain/impact.ts`](../../../../src/domain/impact.ts), [`src/services/impactService.ts`](../../../../src/services/impactService.ts), [`src/features/impact/ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx), [`firebase/firestore.rules`](../../../../firebase/firestore.rules), [`tests/unit/impact.test.ts`](../../../../tests/unit/impact.test.ts)  
**Overall Disposition:** **`VERIFIED`** *(Core Net eligibility, collision prevention, and CSV consistency verified; minor P3 `rejectedRecordCount` note `AUD-3B11-7` logged)*

---

## 1. Adversarial Validation Results (`impact.test.ts` + `AUD_DOM_3`)

- **Canonical Identifier Guard (`isValidCanonicalResourceId()`):** Rejects `''`, `'   '`, leading/trailing whitespace (`' res-1'`, `'res-1 '`), slash paths (`'res/sub'`), parent traversal (`'../escape'`), `undefined`, `null`, and numbers (`123`). Zero silent trimming collisions can occur between `'res-1'` and `' res-1 '`.
- **Service, Aggregation & Export Consistency:** [`createImpactRecord()`](../../../../src/services/impactService.ts#L29), [`isNetEligibleImpactRecord()`](../../../../src/domain/impact.ts), [`deduplicateImpactRecords()`](../../../../src/domain/impact.ts), [`selectNetEligibleImpactRecords()`](../../../../src/domain/impact.ts), [`selectNetExportImpactRecords()`](../../../../src/domain/impact.ts), [`aggregateImpactRecords()`](../../../../src/domain/impact.ts), and Firestore `impactRecords` create Rules enforce identical `^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$` boundaries.
- **Priority vs Rejected Ranking (`E-1` / `DOM-P8`):** Newer `REJECTED` or `PENDING_REVIEW` entries remain strictly prevented from shadowing older `APPROVED` verified records in both Net counts and Net CSV exports (`impact.test.ts` `11/11` passed).

---

## 2. Minor P3 Observation (`AUD-3B11-7`)

- Direct domain probe **`AUD_DOM_3`** passed an `ImpactRecord` with `resourceId: '   '` and `reviewStatus: 'REJECTED'` into `aggregateImpactRecords()`. Result: `approvedOutcomeCount: 0`, `totalDocumentedOutcomes: 0` (correctly excluded from Net totals/exports), while `rejectedRecordCount` reported **`1`**. Counting invalid-ID rejected rows in `rejectedRecordCount` does not inflate environmental impact metrics, though filtering invalid IDs before counting `rejectedRecordCount` would align telemetry cleanly.
