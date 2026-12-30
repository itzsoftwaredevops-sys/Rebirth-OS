# REBIRTH OS — Phase 3B.6: Expand-Contract Deployment & Rollback Compatibility Strategy (`H-1`)

**Date (UTC):** `2026-12-12T14:40Z`  
**Finding Covered:** `H-1` (Asymmetric Rules↔Hosting Compatibility & Legacy Passport Migration)  
**Current Live Baseline:** `2feb021b41c02c3e832112eb8378da95ab65c7e8` (`https://rebirth-os.web.app`, Rules + Hosting UNTOUCHED)  
**Authorized Status:** **LOCAL DESIGN & EMULATOR SIMULATION ONLY — NO PRODUCTION DEPLOY EXECUTED**

---

## 1. Why Naive Sequential Deployment Fails (Proven in Emulator)

Executing `tests/security/expandContractCompatibility.test.ts` Test 3 against `git show 2feb021:firebase/firestore.rules` proved that deploying the new Phase 3B.6 frontend (`Hosting`) directly onto live `2feb021` Rules **breaks**:
1. New user registration batches writing `users/{uid}/policyAcceptances/{acceptanceId}` (`PERMISSION_DENIED` on `2feb021` rules).
2. Passport issuance writing `resourcePassportLocks/{resourceId}` (`PERMISSION_DENIED` on `2feb021` rules).
3. Admin recording of `stakeholderInterviews` (`PERMISSION_DENIED` on `2feb021` rules).

Conversely, deploying final Contract Rules ([`firebase/firestore.rules`](../../../../firebase/firestore.rules)) before upgrading live `2feb021` clients **breaks** `2feb021` clients attempting `registerAccount()` (no `policyAcceptances` write) or `issuePassportForResource()` (no `resourcePassportLocks` write).

---

## 2. Four-Stage Zero-Downtime Expand-Contract Rollout Plan

### Stage A — Expand Rules Deploy (Backward-Compatible Bridge)
- **Artifact:** [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand)
- **Behavior:**
  - Accepts legacy `2feb021` signups AND new Phase 3B.6 `policyAcceptances` atomic signups.
  - Accepts `2feb021` passport issuance on **un-locked** resources (`!exists(resourcePassportLocks/{resourceId})`) while blocking duplicate issuance if a lock exists, and supports full atomic Phase 3B.6 `resourcePassportLocks` + `passports` batches.
  - Enforces all cross-tenant protections (`C-6`), whitespace reason guards (`C-1`), admin lifecycle boundaries (`C-2`), and privacy guards (`C-5`, `F-1`).
- **Pre-condition:** Explicit operator approval for Stage A Rules deploy (`firebase deploy --only firestore:rules` using Stage A rules content).

### Stage B — Hosting Deploy (Phase 3B.6 Frontend Release)
- **Behavior:** All new browser sessions immediately use atomic `registerAccount()`, `resourcePassportLocks` `runTransaction`, `selectNetExportImpactRecords()`, `ResourceDetailPage` conflict UI, and `stakeholderInterviews`.
- **Cache-transition safety:** Any stale cached `2feb021` tab remains functional during Stage A without `PERMISSION_DENIED` errors, while locked resources cannot be double-issued.

### Stage C — Idempotent Lock Audit & Backfill (Operator Controlled)
- **Planner:** [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts#L29) (`planPassportLockBackfill()`).
- **Process:**
  1. Scan live `passports` and existing `resourcePassportLocks` read-only.
  2. Skip `alreadyLocked` entries idempotently.
  3. Quarantining/resolving any `duplicateConflicts` (`>= 2` passports sharing one `resourceId`) before advancing to Stage D.
  4. Write missing `resourcePassportLocks/{resourceId}` records for `readyToBackfill` singletons under explicit operator authorization.

### Stage D — Contract Rules Deploy (`firebase/firestore.rules`)
- **Artifact:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules)
- **Pre-conditions:** Stage B Hosting live, zero `2feb021` cached write traffic remaining, and Stage C confirms zero un-locked or conflicting live passports.
- **Behavior:** Strictly enforces mandatory `policyAcceptances` on all user creates (`B-1`) and mandatory `resourcePassportLocks` on all passport creates (`C-4`).

---

## 3. Compatibility & Rollback Matrix (Verified)

| Client Version | Rules Deployed | Passport Issue (`C-4`) | Registration (`B-1`–`B-3`) | Safe Rollback Path |
| :--- | :--- | :--- | :--- | :--- |
| `2feb021` | `2feb021` Rules *(Live Now)* | Legacy Works | Legacy Works | N/A |
| **`2feb021`** | **Stage A Expand** | **Works (blocked if lock exists)** | **Works** | Roll back to `2feb021` Rules |
| **Phase 3B.6** | **Stage A Expand** | **Works (atomic lock enforced)** | **Works (atomic acceptance enforced)** | Roll back Hosting to `2feb021` safely while on Stage A Expand |
| **Phase 3B.6** | `2feb021` Rules | **FAILS** *(Proven in Emulator)* | **FAILS** *(Proven in Emulator)* | Deploy Stage A Expand first (never Hosting first) |
| **`2feb021`** | **Stage D Contract** | **FAILS** *(Proven in Emulator)* | **FAILS** *(Proven in Emulator)* | **Mandatory Rule:** Roll back Stage D Contract -> Stage A Expand **before** rolling back Hosting -> `2feb021` |
| **Phase 3B.6** | **Stage D Contract** | **Works (strict lock enforced)** | **Works (strict acceptance enforced)** | Roll back Rules to Stage A Expand first, then rollback Hosting if needed |

---

## 4. Emulator Proof Summary ([`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts))

1. **Test 1:** Stage A Expand cleanly executes both legacy `2feb021` client operations and new Phase 3B.6 atomic operations while blocking duplicates against locked resources (`assertFails`).
2. **Test 2:** Idempotent `planPassportLockBackfill()` simulation backfills singletons, quarantines duplicate conflicts, and passes strict Stage D Contract enforcement (while proving old `2feb021` clients fail cleanly on Stage D).
3. **Test 3:** Loads live `git show 2feb021:firebase/firestore.rules` directly into Emulator (`rebirth-os-compat-old-rules`) and proves `assertFails` for Phase 3B.6 `policyAcceptances` batches, `resourcePassportLocks` issuance, and `stakeholderInterviews` creation—proving Stage A Rules must precede Stage B Hosting.
