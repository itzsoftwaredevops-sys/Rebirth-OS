# Phase 3B.12 — AUD-3B11-4: Migration Conflict Diagnostic Accuracy

**Mode:** Local remediation only · **HEAD:** `138c5c5` · **Live production:** `2feb021` (unchanged)
**Status:** FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION

## 1. Original defect
`DUPLICATE_LOCK_ID` quarantined every affected lock, so `safeBackfillCandidates` was correctly 0. However, `summary.duplicateLocks` and `summary.conflictingMappings` were undercounted (reported as 0) because of an early `continue`.

## 2. Remediation
File: [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts)

- Duplicate passport IDs, duplicate lock IDs, and lock-document counts are accumulated **before** any early `continue`.
- `PassportLockInventorySummary` gains breakdown counters: `duplicatePassportIds`, `duplicateLockIds`, `multipleLocksPerResource`, `sharedPassportLocks`, `crossResourceMismatches`.
- `conflictingMappings` counts quarantine items in every conflict category: `DUPLICATE_LOCK_ID`, `DUPLICATE_PASSPORT_ID`, `MULTIPLE_LOCKS_FOR_RESOURCE`, `PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS`, `LOCK_PASSPORT_RESOURCE_MISMATCH`, `LOCK_POINTS_TO_MISSING_PASSPORT`, `LOCK_POINTS_TO_WRONG_PASSPORT`, `OWNERSHIP_OR_ORG_MISMATCH`.
- **Fail-closed change (behavioural):**
  - A new set, `resourcesAffectedByCrossResourceLockMismatch`, records every resource whose valid passport is already referenced by a lock on a *different* resource.
  - Such a resource is no longer queued in `readyToBackfill`. Previously it was, and backfilling it would have created a second lock for the same passport, i.e. picked an arbitrary winner.
  - The single deterministic `LOCK_PASSPORT_RESOURCE_MISMATCH` quarantine item on the locking resource is kept.

## 3. Test evidence
[`tests/unit/passportLockInventoryScanner.test.ts`](../../../../tests/unit/passportLockInventoryScanner.test.ts):
- Three locks for one resource: `duplicateLockIds=1`, `duplicateLocks=3`, `conflictingMappings=1`, `safeBackfillCandidates=0`.
- Simultaneous duplicate IDs plus multi-resource conflicts: `readyToBackfill=[]`, `duplicatePassportIds=1`, `duplicateLockIds=1`, `sharedPassportLocks=1`, `crossResourceMismatches=1`, `duplicateLocks=4`, `conflictingMappings=4`, `quarantineCandidates=4`.
- **Test expectation change (disclosed):** the Phase 3B.10 test `detects duplicate passports with an existing lock and cross-resource lock/passport mismatch` previously expected `readyToBackfill` to equal `['res-two']`. In that test, `res-two`'s passport `p-other-2` is already referenced by `res-one`'s lock. The expectation was changed to `[]` to match the fail-closed rule above ("never choose an arbitrary winner").

The final `npm run test` run: 113/113 passed.

## 4. Limitations
- The planner and scanner were exercised only with synthetic fixtures and Emulator data.
- The production scanner was **not** invoked.
