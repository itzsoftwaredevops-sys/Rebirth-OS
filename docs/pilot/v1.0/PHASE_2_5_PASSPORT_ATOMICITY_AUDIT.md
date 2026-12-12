# REBIRTH OS — Pilot Operations v1.0: Phase 2.5 Passport Atomicity & Data Consistency Audit

**Audited Code:** [`src/services/passportService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/passportService.ts) (`519` lines), [`src/services/adminService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/adminService.ts#L213-L246), [`firebase/firestore.rules`](file:///c:/Users/HP/Rebirth-OS/firebase/firestore.rules#L199-L337)  
**Mocked Unit Tests:** [`tests/unit/passportAtomic.test.ts`](file:///c:/Users/HP/Rebirth-OS/tests/unit/passportAtomic.test.ts) (`6/6` pass under mocked `firebase/firestore`)

---

## 1. Operation-by-Operation Atomicity & Concurrency Review

### 1.1 `issuePassportForResource()` (`passportService.ts` L127–216)
- **Implementation:** Computes `genesisHash` via Web Crypto (`computeCustodyEventHash`) first, then constructs a single 5-write `writeBatch(db)` (`passports/{id}`, `passports/{id}/events/{eventId}`, `publicPassports/{num}`, `publicPassports/{num}/events/{eventId}`, `auditLogs/{id}`) and commits once (`batch.commit()`).
- **Atomicity Assessment:** Genuine all-or-nothing batch semantics in Firestore. Partial writes (e.g., private passport created without genesis event or public projection) cannot commit if any rule rejects any of the 5 writes.
- **Identified Gaps:**
  1. **Real-Emulator Verification Gap (`F-02b`):** `tests/unit/passportAtomic.test.ts` mocks `writeBatch`, and Emulator Scenario `K` (`tests/security/firestore.rules.test.ts` L817–877) commits only 4 documents (omitting `auditLogs/{id}`). The full 5-document batch has **not** been executed against the live Firestore Emulator yet.
  2. **1:1 Resource-to-Passport Uniqueness Not Enforced (`F-03`):** `issuePassportForResource()` generates a fresh random `passportRef` and `passportNumber` without updating `resources/{resourceId}` or locking a deterministic passport ID. Double-clicking **Issue Digital Rebirth Passport** in fast succession can create duplicate active passports for the same resource.

### 1.2 `appendCustodyEvent()` (`passportService.ts` L316–434)
- **Implementation:** Wraps custody event creation in `runTransaction(db, async (tx) => ...)`:
  - Reads authoritative `livePassport` inside `tx.get(passportRef)` (L329).
  - Enforces optimistic concurrency check: compares `livePassport.latestEventHash !== options.passport.latestEventHash` and throws `PassportConflictError` (L339–343).
  - Enforces lifecycle transitions via `canTransitionLifecycleStatus()` (L345–353).
  - Computes next SHA-256 chain hash from `livePassport.latestEventHash` inside the transaction.
  - Updates `passports/{id}`, writes `passports/{id}/events/{eventId}`, synchronizes `publicPassports/{num}` + `publicPassports/{num}/events/{eventId}` when `publicVisibility === 'PUBLIC'`, and writes `auditLogs/{id}` inside the same transaction.
- **Retry Safety:** `eventRef` and `auditRef` are instantiated once outside `runTransaction()` (L325–326), so Firestore automatic contention retries write deterministically to the same document IDs without duplicating events if the transaction commits once. `latestEventHash` check prevents duplicate commits from stale UI tabs after another transaction commits.
- **Verification Gap (`F-02b`):** Zero real Firestore Emulator tests execute `appendCustodyEvent()` via `runTransaction()` against `getAfter()`/`existsAfter()` rules (especially `ATTESTED` partner writes and concurrent write contention).

### 1.3 `togglePassportVisibility()` (`passportService.ts` L436–519)
- **Implementation:** Fetches `events = await listPassportEvents(passport.id)` outside the transaction when `targetVisibility === 'PUBLIC'` (L445), enters `runTransaction(db, ...)`, verifies `livePassport.publicVisibility === passport.publicVisibility` (or throws `PassportConflictError`, L458–462), checks existing `publicPassports/{num}/events/{id}` / `publicPassports/{num}` docs before any writes, then atomically flips `publicVisibility`, creates or deletes `publicPassports/{num}`, syncs missing public event projections, and logs to `auditLogs`.
- **Identified Defects:**
  1. **`PRIVATE → PUBLIC` Rules Failure for `ATTESTED`/`INDEPENDENTLY_VERIFIED` Events (`F-02c` — P1):** Under `firebase/firestore.rules` L325–333, writing `publicPassports/{num}/events/{eventId}` requires the current user to satisfy `RECORDED`, `isPlatformAdmin()`, or `isPartnerMember(orgId)`. If an `ATTESTED` or `INDEPENDENTLY_VERIFIED` event was appended earlier and an individual/non-partner org owner later hides and re-publishes the passport, `togglePassportVisibility()` fails with `PERMISSION_DENIED`.
  2. **Orphaned Public Subcollection on `PUBLIC → PRIVATE` (`F-02c`):** `tx.delete(publicRef)` deletes `publicPassports/{num}` while leaving `publicPassports/{num}/events/*` stored in Firestore. Direct reads on `/publicPassports/{num}/events/{id}` fail because rule L307 checks `exists(/databases/$(database)/documents/publicPassports/$(passportNumber))`, but re-publishing later leaves event synchronization coupled to prior subcollection documents and slightly increases orphaned storage.
  3. **Outside-Transaction Event Read Race (`F-03`):** `listPassportEvents()` runs at L445 before `runTransaction()` starts; if an event was appended concurrently, `latestEventHash` isn't checked inside `togglePassportVisibility` (though `PassportDetailPage` cannot easily do both simultaneously in a single click, checking `events.length` or re-checking `livePassport` minimizes divergence).

### 1.4 `adminVerifyPassportIndependently()` (`src/services/adminService.ts`) — **REMEDIATED (`2026-12-12T10:12Z`)**
- Refactored from sequential writes + `.catch(() => undefined)` to a single atomic `runTransaction(db, async (tx) => ...)` updating `passports/{passportId}`, synchronizing `publicPassports/{passportNumber}` when `PUBLIC`, and writing `PASSPORT_INDEPENDENTLY_VERIFIED` into `auditLogs`.
- `AdminPassportsPage` wraps the call cleanly in `try/catch` and surfaces transaction failures in an `AlertBanner`.

---

## 2. Guarantees Matrix (Post-Remediation `2026-12-12T10:12Z`)

| Guarantee | What Mocked Unit Tests (`passportAtomic.test.ts` 6/6) Prove | What Real Emulator Tests (`firestore.rules.test.ts` 19/19, Scenario `K`) Prove | Remaining Non-Blocking Gap |
| :--- | :--- | :--- | :--- |
| Payload shapes, hash chaining, `PassportConflictError`, invalid transitions | **PROVEN** (`6/6` pass) | N/A | N/A |
| Atomic 5-doc `issuePassportForResource` batch (incl. `auditLogs`) | Payload structure | **PROVEN** in real Emulator Scenario `K` (`okBatch` 5 docs succeed; cross-tenant `badBatch` denied) | 1:1 `resources/{id}` duplicate-passport lock (`F-03` P2) |
| Real `runTransaction` `appendCustodyEvent` (`ATTESTED` partner vs denied ordinary user) | Conflict/transition checks | **PROVEN** in real Emulator Scenario `K` (`partner-user` `ATTESTED` succeeds; `ordinary-user` `ATTESTED` denied atomically) | N/A |
| Real `runTransaction` `togglePassportVisibility` (`PUBLIC → PRIVATE` event cleanup + `PRIVATE → PUBLIC` republish) | Toggle state/conflict | **PROVEN** in real Emulator Scenario `K` (caught and fixed real L307 `allow get` bug + added atomic subcollection mirror cleanup & exact-copy republish rule) | `listPassportEvents()` read precedes `runTransaction` (`F-03` P2) |
| `adminVerifyPassportIndependently` `runTransaction` atomicity | N/A | **PROVEN** in real Emulator Scenario `K` (`plat-admin` updates `passports`, `publicPassports`, and `auditLogs` atomically) | N/A |
