# Phase 3B.13 — Independent Audit: Passport-Lock Migration Planner (`AUD-3B11-4` & §4.B)

**Mode:** Strict Independent Audit (Read-Only) · **HEAD:** `138c5c5` · **Live Production:** `2feb021` (unchanged)
**Verdict on `AUD-3B11-4`:** **VERIFIED** · **Section 4.B:** **PARTIALLY VERIFIED — New Finding `AUD-3B13-3` (P3)**

## 1. Inspected Implementation & Modified Test
- [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts) (`planPassportLockBackfill()`, `planPassportLockBackfillFromInventory()`).
- Modified Phase 3B.10 test in [`tests/unit/passportLockInventoryScanner.test.ts`](../../../../tests/unit/passportLockInventoryScanner.test.ts) (`res-two` expectation changed from `['res-two']` to `[]`).

## 2. Independent Synthetic Probe Results (`probe_planner.mjs`)

| Case | Scenario | `readyToBackfill` | `quarantine` Categories | Summary Counters |
| :--- | :--- | :---: | :--- | :--- |
| 1 | `res-one` lock points to `p-other-2` (belongs to `res-two`); both have passports | `[]` | `LOCK_PASSPORT_RESOURCE_MISMATCH` (`res-one`) | `crossResourceMismatches=1`, `conflictingMappings=1`, `quarantineCandidates=1`, `safeBackfillCandidates=0` |
| 1b | `res-one` lock points to `p-other-2` (`res-two`); `res-one` has no passport | `[]` | `LOCK_PASSPORT_RESOURCE_MISMATCH` (`res-one`) | `crossResourceMismatches=1`, `conflictingMappings=1`, `quarantineCandidates=1` |
| 2 | Legitimate empty inventory (`0` passports, `0` locks, `0` resources) | `[]` | `[]` | `totalPassportsDiscovered=0`, `quarantineCandidates=0`, `conflictingMappings=0`, `inventoryComplete=true` |
| 3 | Two locks (`res-a`, `res-b`) referencing shared passport `p-sh` | `[]` | `PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS` (`res-a`) | `sharedPassportLocks=1`, `duplicateLocks=2`, `conflictingMappings=1`, `quarantineCandidates=1` |
| 4 | Incomplete inventory (`completed=false`, `failedPages=1`) | `[]` | `INCOMPLETE_INVENTORY` | `inventoryComplete=false`, `eligibleForBackfill=false`, `quarantineCandidates=1` |
| 5 | Determinism (forward vs reversed input arrays) | Identical | Identical | `JSON.stringify(fwd) === JSON.stringify(rev)` -> **`true`** |
| 6 | Missing backing resource + malformed lock ID | `[]` | `MALFORMED_LOCK_RECORD`, `MISSING_BACKING_RESOURCE` | `missingResources=1`, `malformedRecords=1`, `conflictingMappings=0`, `quarantineCandidates=2` |

## 3. Key Findings
1. **Fail-Closed & No Winner Selection (Confirmed):** In Case 1 and Case 1b, `res-two` is NOT queued for backfill (`readyToBackfill: []`), preventing a second lock from being created for `p-other-2`. The modified Phase 3B.10 test expectation (`[]`) is technically justified and safer than the prior `['res-two']` expectation.
2. **Empty vs Conflicted Distinction (Confirmed):** Case 2 reports `totalPassportsDiscovered=0, quarantineCandidates=0, conflictingMappings=0` whereas Case 1 reports `quarantineCandidates=1, crossResourceMismatches=1, conflictingMappings=1`. Preflight blocks Case 1 and accepts Case 2.
3. **Diagnostic Accuracy (`AUD-3B11-4`, Confirmed):** Duplicate IDs (`duplicatePassportIds`, `duplicateLockIds`) and `duplicateLocks` / `conflictingMappings` are accumulated before early exits; unit tests confirm 3-lock and simultaneous multi-conflict scenarios.
4. **Residual Finding `AUD-3B13-3` (P3):** When `resourcesAffectedByCrossResourceLockMismatch.has(resourceId)` triggers `continue` on `res-two`, `res-two` receives **no dedicated `PassportLockQuarantineItem` with `resourceId: "res-two"`** (only `res-one` is quarantined, referencing `res-two` inside its prose `reason`), and `resourcesById` checks for `res-two` are bypassed. An explicit quarantine entry for `res-two` (e.g., `PASSPORT_CLAIMED_BY_OTHER_RESOURCE_LOCK`) would ensure `res-two` is directly visible in per-resource quarantine tables.
