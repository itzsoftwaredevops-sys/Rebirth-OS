# REBIRTH OS — Phase 3B.8: Passport Lock Backfill Planner Remediation (`DOM-P6`, `DOM-P7`, `DOM-P7b`)

**Date (UTC):** `2026-12-12T18:30Z`  
**Findings Covered:** `DOM-P6`, `DOM-P7`, `DOM-P7b` (**P1 Pre-Migration Blocker**)  
**Target File:** [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts)

---

## 1. Root Cause Reproduced in Phase 3B.7
1. `planPassportLockBackfill()` accepted `existingLockResourceIds: ReadonlySet<string>` instead of inspecting existing lock `passportId` values and backing resources — causing it to report `conflicts: 0` when an already-locked resource had 2 duplicate passports (`DOM_P6`) and leaving lock-to-passport mismatches undetected.
2. Output array ordering depended on input traversal order (`DOM_P7`).
3. Malformed passport records with whitespace/empty required identifiers were routed directly into `readyToBackfill` (`DOM_P7b`).

---

## 2. Implemented Planner Redesign

Updated [`planPassportLockBackfill(input: PlanPassportLockBackfillInput)`](../../../../src/domain/passportLockMigration.ts) as a strictly **read-only, fail-closed, deterministic** planner accepting `{ passports, existingLocks, resources? }` and returning `{ alreadyLocked, readyToBackfill, duplicateConflicts, quarantine, malformedRecords }`:

- **Malformed Quarantine (`DOM_P7b`):** Validates trimmed non-empty `id`, `resourceId`, `passportNumber`, `ownerUid`, `createdAt` (and valid nullable `organisationId`) on passports (`MALFORMED_PASSPORT_RECORD`) plus `id`, `resourceId`, `passportId`, and `lock.id === lock.resourceId` on locks (`MALFORMED_LOCK_RECORD`). Malformed items never enter `readyToBackfill`.
- **Duplicate Conflicts With or Without Locks (`DOM_P6`):** Groups valid passports by `resourceId` independently of lock existence. Any `resourceId` with `>= 2` passports emits a structured conflict group (`DUPLICATE_PASSPORTS_NO_LOCK` or `DUPLICATE_PASSPORTS_WITH_EXISTING_LOCK`) into both `duplicateConflicts` and `quarantine` without picking a winner or inserting into `alreadyLocked`.
- **Lock & Reference Integrity Checks:**
  - Lock referencing a `resourceId` with no passport -> quarantined as `LOCK_POINTS_TO_MISSING_PASSPORT`.
  - Existing lock `passportId !== passport.id` -> quarantined as `LOCK_POINTS_TO_WRONG_PASSPORT`.
  - Missing backing resource (when `resources` map supplied) -> quarantined as `MISSING_BACKING_RESOURCE`.
  - Owner or `organisationId` mismatch across resource/passport/lock -> quarantined as `OWNERSHIP_OR_ORG_MISMATCH`.
- **Deterministic Idempotent Sorting (`DOM_P7`):** All 5 output arrays (`alreadyLocked`, `readyToBackfill`, `duplicateConflicts` + inner `passports`, `quarantine`, `malformedRecords`) are lexicographically sorted independently of input order.

---

## 3. Verification Evidence

- **Unit suite ([`tests/unit/passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts)):** Added `4` comprehensive planner tests (`13/13` passing in file; `90/90` unit total, Exit `0`) covering all 10 required scenarios: duplicate passports (with and without lock), wrong-passport lock, missing passport, missing resource, empty/whitespace IDs, malformed records, conflicting org/owner references, randomized input order byte-equality, and repeated execution idempotency.
- **Emulator simulation ([`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts)):** Updated Test 2 disposable backfill & quarantine simulation (`3/3` passing, Exit `0`) passing full `passports`, `existingLocks`, and `resources`.

**Status:** **`FIXED LOCALLY`** (pending independent verification prior to Stage C operator audit).
