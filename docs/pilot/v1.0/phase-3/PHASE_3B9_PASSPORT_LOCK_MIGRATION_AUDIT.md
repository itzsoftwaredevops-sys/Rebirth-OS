# REBIRTH OS — Phase 3B.9: Passport Lock Migration Planner Audit (`C-4`, `DOM-P6/P7/P7b`)

**Audit Date (UTC):** `2026-12-12T19:16Z`  
**Inspected Code:** [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts#L1-L235), [`tests/unit/passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts), [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs)

---

## 1. Phase 3B.8 Improvements Verified

- `planPassportLockBackfill()` (`src/domain/passportLockMigration.ts` L114) replaced the naive `ReadonlySet<string>` API with structured `{ passports, existingLocks, resources? }` inputs.
- Verified behaviors confirmed in source inspection and `passportAtomic.test.ts` (`13/13` passed):
  - Pure, read-only execution with deterministic lexicographic sorting (`compareStrings`).
  - Rejects and quarantines malformed passports (`MALFORMED_PASSPORT_RECORD`) and malformed/mismatched-ID locks (`MALFORMED_LOCK_RECORD`) instead of scheduling them into `readyToBackfill`.
  - Detects duplicate passports sharing a `resourceId` both without a lock (`DUPLICATE_PASSPORTS_NO_LOCK`) and with an existing lock (`DUPLICATE_PASSPORTS_WITH_EXISTING_LOCK`).
  - Validates optional backing `resources` references (`MISSING_BACKING_RESOURCE`, `OWNERSHIP_OR_ORG_MISMATCH`) and flags locks pointing to missing/wrong passports.

---

## 2. Independent Red-Team Domain Probes (`RT_DOM_1` & `RT_DOM_2`)

Compiled [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts) directly via `esbuild` and executed adversarial inputs:

| Probe ID | Adversarial Input | Observed Output | Assessment |
| :--- | :--- | :--- | :--- |
| **`RT_DOM_1`** | Resource `res-1` has 1 valid passport (`pass-1`) AND **two** locks referencing `res-1` (`lockA` -> `pass-1`, `lockB` -> `pass-999` or duplicate conflicting `resourceId` locks) | `{"alreadyLocked":["res-1"],"quarantine":[]}` | **RESIDUAL DEFECT (`P1 Pre-Mig` / `RT-MIG-1`):** `const existingLock = locks[0] ?? null;` (`L201`) inspects **only `locks[0]`**, silently ignoring subsequent conflicting locks for the same `resourceId` instead of quarantining `locks.length > 1`. |
| **`RT_DOM_2`** | Two malformed/distinct passports sharing duplicate passport ID or duplicate resource without lock | `{"ready":0,"conflicts":1,"quarantine":["DUPLICATE_PASSPORTS_NO_LOCK"]}` | Multi-passport resource without lock properly quarantined, **though** same-`passportId` across different resources would not trigger duplicate-ID conflict detection without an explicit passport-ID uniqueness check. |

---

## 3. Operational Stage C Readiness Gap (`RT-MIG-1`)

Inspection of the repository confirms:
1. No executable, paginated production reader script or admin batch runner exists yet in `scripts/` or [`src/services/adminService.ts`](../../../../src/services/adminService.ts) to export **all** live `passports`, `resourcePassportLocks`, and `resources` documents without pagination truncation into `planPassportLockBackfill()`. (Existing list queries in `adminService.ts` default to `maxItems = 50`.)
2. Before running any live Stage C migration under operator authorization:
   - Fix `locks[0]` at [`src/domain/passportLockMigration.ts#L201`](../../../../src/domain/passportLockMigration.ts#L201) to quarantine whenever `locks.length > 1` (even when `locks[0]` looks valid).
   - Provide an un-capped paginated read-only scanner + controlled backfill runner for Stage C that executes `planPassportLockBackfill()` against 100% of live documents.

---

## 4. Overall Disposition

- Core `DOM-P6` / `DOM-P7` / `DOM-P7b` redesign is **`PARTIALLY VERIFIED`** (strong improvement over Phase 3B.6, 13/13 unit tests pass), with **`RT-MIG-1` (`locks[0]` blind spot + missing un-capped Stage C runner)** tracked as a **Stage C pre-migration blocker**.
