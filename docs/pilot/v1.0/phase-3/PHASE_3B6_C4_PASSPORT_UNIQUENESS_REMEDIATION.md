# REBIRTH OS — Phase 3B.6: C-4 Passport Ownership & 1:1 Uniqueness Remediation

**Date (UTC):** `2026-12-12T14:40Z`  
**Finding Covered:** `C-4` (Original Phase 3A `F03-5` — **P1**)  
**Target Environment:** Local working tree on `main` (`HEAD = 138c5c5747fe3b35d01a30861aba945d3dd9d3a3`); live `2feb021` **NOT modified**

---

## 1. Root Cause Summary (from Phase 3B.5)

1. [`firebase/firestore.rules`](../../../../firebase/firestore.rules) previously required `request.resource.data.ownerUid == request.auth.uid` on `passports` create, breaking legitimate non-creator organisation admins and active organisation members when [`passportService.ts`](../../../../src/services/passportService.ts) sets `ownerUid: resource.ownerUid` for shared organisational resources.
2. `passports` and `resourcePassportLocks` did not bind `ownerUid` and `organisationId` directly to `get(/databases/$(database)/documents/resources/$(resourceId)).data`, allowing potential cross-org mismatch or lock decoupling.
3. [`ResourceDetailPage.tsx`](../../../../src/features/resources/ResourceDetailPage.tsx) previously swallowed `PassportConflictError` and did not query the lock or render actionable conflict recovery UI.
4. Legacy `2feb021` passports lack `resourcePassportLocks/{resourceId}` documents and require an idempotent migration/audit plan before strict contract lock enforcement (`H-1`).

---

## 2. Implemented Remediation

### A. Firestore Rules Ownership & Lock Alignment ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L298-L355))
- **Authorised Issuance Without Ownership Forgery:** Both `match /resourcePassportLocks/{resourceId}` (L298) and `match /passports/{passportId}` (L335) verify against the backing `resources/{resourceId}` document:
  - `res.ownerUid == request.resource.data.ownerUid`
  - `res.organisationId == request.resource.data.organisationId`
  - `request.auth.uid == res.ownerUid || (res.organisationId != null && isActiveOrgMember(res.organisationId))`
- **Mutual Atomic Lock Coupling (`getAfter` / `existsAfter`):**
  - `resourcePassportLocks/{resourceId}` create requires `!exists(/databases/$(database)/documents/resourcePassportLocks/$(resourceId))`, `resourceId == request.resource.data.resourceId`, `createdByUid == request.auth.uid`, and mutual `existsAfter`/`getAfter` parity with `/passports/$(passportId)`.
  - `passports/{passportId}` create requires `existsAfter(/databases/$(database)/documents/resourcePassportLocks/$(resourceId))` and `getAfter(...).data.passportId == passportId`, ensuring an attacker cannot bypass the lock by inventing alternate document IDs.
  - `resourcePassportLocks` updates and deletes are strictly disallowed (`allow update, delete: if false`).

### B. Client UI Lock Lookup & `PassportConflictError` Recovery ([`src/services/passportService.ts`](../../../../src/services/passportService.ts), [`src/features/resources/ResourceDetailPage.tsx`](../../../../src/features/resources/ResourceDetailPage.tsx#L26-L43))
- Exported `ResourcePassportLock` and `getPassportLockForResource(resourceId)` in [`passportService.ts`](../../../../src/services/passportService.ts).
- Updated [`ResourceDetailPage.tsx`](../../../../src/features/resources/ResourceDetailPage.tsx#L26-L43) to query `getPassportLockForResource(resourceId)`, render a direct **Open Digital Rebirth Passport (...)** action when already locked, surface `PassportConflictError` explicitly in the UI with a recovery link, and sanitize unexpected Firestore errors with [`sanitizeFirestoreError()`](../../../../src/domain/privacy.ts#L91).

### C. Idempotent Backfill Planner ([`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts#L3-L29))
- Created pure migration planner `planPassportLockBackfill()` categorizing live passport records into:
  - `alreadyLocked` (skip idempotently)
  - `readyToBackfill` (exactly 1 passport lacking a lock document)
  - `duplicateConflicts` (`>= 2` passports sharing a `resourceId`, flagged for operator quarantine before Stage D Contract Rules)

---

## 3. Verification Evidence

- **Unit suite ([`tests/unit/passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts)):** `9/9` passed within `npm run test` (`17` files, `84/84` passed, exit `0`).
- **Firestore Emulator Scenario K ([`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts)):** `21/21` passed within `npm run test:rules` (`2` files, `24/24` passed, exit `0`), proving:
  - Concurrent `runTransaction` contention between `orgA-admin` and `partner-user` (`org-a` active member) on `res-org-race` results in **exactly 1 fulfilled and 1 rejected**.
  - Authorised non-creator org member `partner-user` can cleanly issue a passport on un-locked `res-partner-only` while preserving `ownerUid: 'orgA-admin'` and `organisationId: 'org-a'`.
- **Disposable Migration Simulation ([`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts)):** `3/3` passed within `npm run test:rules`, verifying Stage A Expand compatibility with legacy `2feb021` clients, idempotent backfill + duplicate quarantine via `planPassportLockBackfill()`, and Stage D Contract lock enforcement.

---

## 4. Production Compatibility & Status

- **Live `2feb021` Note:** Direct deployment of Contract Rules without Stage A Expand would reject `2feb021` passport creation because `2feb021` does not write `resourcePassportLocks`. Resolved via [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) and the 4-stage Expand-Contract runbook ([`PHASE_3B6_DEPLOYMENT_COMPATIBILITY_STRATEGY.md`](PHASE_3B6_DEPLOYMENT_COMPATIBILITY_STRATEGY.md)).
- **Status (`C-4` / `F03-5`):** **`CLOSED (Local Verified)`** — external live Stage C lock backfill audit remains part of operator rollout execution.
