# REBIRTH OS — Phase 3B.10: Error Sanitisation (`RT-ERR-1`) & Net Eligibility Validation (`RT_DOM_3`)

**Date (UTC):** `2026-12-12T21:05Z`  
**Finding IDs:** `RT-ERR-1` (P3), `RT_DOM_3` (P3)  
**Statuses:** **`FIXED LOCALLY`**

---

## Part A — `RT-ERR-1`: Fail-Closed Firebase Error Sanitisation

- **Original Severity:** **P3** *(related to `F04-6`, `RT_DOM_4`)*
- **Root Cause:** [`sanitizeFirestoreError()`](../../../../src/domain/privacy.ts#L122) previously fell back to `return msg.trim() || fallback;` whenever `error.message` did not match `INTERNAL_ERROR_LEAK_PATTERN`, leaking unprefixed internal errors such as `"invalid-argument: Document field foo.bar has unsupported value"` (`RT_DOM_4`). Additionally, [`AdminImpactReviewPage`](../../../../src/features/admin/AdminPages.tsx#L738) displayed raw `err.message` instead of passing errors through `sanitizeFirestoreError()`.
- **Files & Functions Changed:**
  - [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts): Exported [`UserFacingValidationError`](../../../../src/domain/privacy.ts) and replaced the permissive passthrough with **fail-closed classification** mapping `requires an index`, `permission-denied`/`unauthenticated`, `invalid-argument`/`document field`, `not-found`, `unavailable`/`network`/`offline`, and `aborted`/`failed-precondition` to static safe messages and ALWAYS returning `fallback` for unrecognized internal errors. Also tightened stack-trace pattern so ordinary prose (`"at least 5 characters"`) is not stripped on explicit `UserFacingValidationError` messages.
  - [`src/services/adminService.ts`](../../../../src/services/adminService.ts#L335): Uses `UserFacingValidationError` for explicit form validation messages inside [`adminReviewImpactRecord()`](../../../../src/services/adminService.ts#L335).
  - [`src/features/admin/AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx): Wired `sanitizeFirestoreError(err, 'Impact record review failed.')` into `AdminImpactReviewPage`.
- **Adversarial Test Scenario & Actual Result:** [`tests/unit/publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts) (`7/7` passed) verified `invalid-argument: Document field foo.bar has unsupported value`, `not-found: No document to update: users/secret-uid`, `permission-denied`, missing index console URL, `unavailable`, unprefixed GCS bucket error, and opaque values never expose raw messages, while `UserFacingValidationError` passes safely.
- **Remaining Limitation:** Client-side validation errors raised outside `adminReviewImpactRecord` that use plain `Error` will display the generic `fallback` when passed to `sanitizeFirestoreError()`; additional validation sites can opt into `UserFacingValidationError` cleanly if domain-specific text is desired.

---

## Part B — `RT_DOM_3`: Canonical Resource Identifier Validation

- **Original Severity:** **P3** *(related to `MET-01`, `DOM-P8`)*
- **Root Cause:** [`isNetEligibleImpactRecord()`](../../../../src/domain/impact.ts) and [`deduplicateImpactRecords()`](../../../../src/domain/impact.ts) in [`src/domain/impact.ts`](../../../../src/domain/impact.ts) did not validate `record.resourceId`, admitting whitespace `"   "` (`RT_DOM_3`) and untrimmed IDs.
- **Files & Functions Changed:**
  - [`src/domain/impact.ts`](../../../../src/domain/impact.ts): Added strict [`isValidCanonicalResourceId()`](../../../../src/domain/impact.ts) (`typeof === 'string'`, non-empty, `value === value.trim()` with zero silent trim collisions, no `/` or `..`, `/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/`) and applied it identically across [`isNetEligibleImpactRecord()`](../../../../src/domain/impact.ts), [`deduplicateImpactRecords()`](../../../../src/domain/impact.ts), [`selectNetEligibleImpactRecords()`](../../../../src/domain/impact.ts), [`selectNetExportImpactRecords()`](../../../../src/domain/impact.ts), and [`aggregateImpactRecords()`](../../../../src/domain/impact.ts).
  - [`src/services/impactService.ts`](../../../../src/services/impactService.ts#L29): Enforced [`isValidCanonicalResourceId()`](../../../../src/domain/impact.ts) in `createImpactRecord()`.
  - [`firebase/firestore.rules`](../../../../firebase/firestore.rules) & [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand): Enforced matching canonical `resourceId` regex on `impactRecords` creation.
- **Adversarial Test Scenario & Actual Result:** [`tests/unit/impact.test.ts`](../../../../tests/unit/impact.test.ts) (`11/11` passed) verified `''`, `'   '`, `' res-1'`, `'res-1 '`, `'res/sub'`, `'../escape'`, `undefined`, `null`, and `123` are rejected across Net eligibility, deduplication, dashboard totals, and CSV exports.
- **Remaining Limitation:** Historical records in Firestore with legacy non-matching IDs would be safely excluded from Net verified metrics and CSV exports until remediated.
