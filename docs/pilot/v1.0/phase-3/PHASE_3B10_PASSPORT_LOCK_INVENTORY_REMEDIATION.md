# REBIRTH OS — Phase 3B.10: Passport Lock Inventory & Multi-Lock Remediation (`RT-MIG-1`)

**Date (UTC):** `2026-12-12T21:05Z`  
**Finding ID:** `RT-MIG-1` *(related to `F03-5` / `C-4` / `DOM_P6`)*  
**Original Severity:** **P1 Pre-Migration Blocker**  
**Status:** **`FIXED LOCALLY`**

---

## 1. Root Cause

[`planPassportLockBackfill()`](../../../../src/domain/passportLockMigration.ts#L140) previously evaluated `const existingLock = locks[0] ?? null` after grouping locks by `resourceId`. Whenever multiple locks existed for one resource, a second conflicting lock referencing another passport (`locks[1]`) was silently ignored and the resource was misclassified into `alreadyLocked`. In addition, duplicate `passport.id` or `lock.id` entries, single passports referenced by multiple locks across distinct resources, cross-resource lock/passport mismatches, and incomplete inventory inputs were not systematically quarantined before Stage C backfill planning.

---

## 2. Files & Functions Changed

- [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts):
  - Extended `PassportLockQuarantineCategory` with `'MULTIPLE_LOCKS_FOR_RESOURCE'`, `'PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS'`, `'DUPLICATE_PASSPORT_ID'`, `'DUPLICATE_LOCK_ID'`, `'LOCK_PASSPORT_RESOURCE_MISMATCH'`, and `'INCOMPLETE_INVENTORY'`.
  - Updated [`planPassportLockBackfill()`](../../../../src/domain/passportLockMigration.ts#L140) to inspect **every** lock per resource (`locksByResource`) and **every** resource per passport (`locksByPassportId`), fail closed when `inventoryComplete === false`, reject cross-resource lock/passport bindings, never pick an arbitrary winner, sort every array deterministically, and compute a structured `PassportLockInventorySummary` (`eligibleForBackfill`, `totalPassportsDiscovered`, `totalLocksDiscovered`, `uniqueResources`, `missingLocks`, `duplicatePassports`, `duplicateLocks`, `conflictingMappings`, `missingResources`, `malformedRecords`, `safeBackfillCandidates`, `quarantineCandidates`).
  - Added [`planPassportLockBackfillFromInventory()`](../../../../src/domain/passportLockMigration.ts) gating planner eligibility strictly on `completed === true && failedPages === 0 && skippedRecords === 0 && !error`.
- [`tests/unit/passportLockInventoryScanner.test.ts`](../../../../tests/unit/passportLockInventoryScanner.test.ts) & [`tests/unit/passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts).

---

## 3. Security & Data-Integrity Property Implemented

No resource with ambiguous, duplicate, mismatched, malformed, or partially scanned passport/lock state can ever be placed into `readyToBackfill` or `alreadyLocked`. Conflict quarantine output is 100% deterministic regardless of collection or page input order.

---

## 4. Adversarial Test Scenario & Actual Results

- Unit tests in [`tests/unit/passportLockInventoryScanner.test.ts`](../../../../tests/unit/passportLockInventoryScanner.test.ts) (`8/8` passed) and [`tests/unit/passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts) (`13/13` passed) verified:
  - 3 locks for 1 resource quarantined (`DUPLICATE_LOCK_ID` / `MULTIPLE_LOCKS_FOR_RESOURCE`) with empty `alreadyLocked` and `readyToBackfill`.
  - 2 locks referencing the same `passportId` quarantined (`PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS`).
  - Duplicate passports with an existing lock + cross-resource lock mismatch (`LOCK_PASSPORT_RESOURCE_MISMATCH`).
  - Incomplete inventory input (`completed: false`) returns `eligibleForBackfill: false`, `readyToBackfill: []`, and `INCOMPLETE_INVENTORY`.
  - Randomized input reversal across 260 records produces identical deterministic output (`expect(runA.plan).toEqual(runB.plan)`).

---

## 5. Remaining Limitation

The planner is verified locally on in-memory fixtures and Firestore Emulator collections; live production execution remains prohibited until independent Phase 3B.11 verification and explicit operator authorization for Stage C.
