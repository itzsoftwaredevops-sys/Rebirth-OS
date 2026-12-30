# REBIRTH OS — Phase 3B.7: Deployment Compatibility, Migration & Rollback Audit (`H-1`)

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Compared Artifacts:** `git show 2feb021:firebase/firestore.rules` · [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) · [`firebase/firestore.rules`](../../../../firebase/firestore.rules) · [`firebase.json`](../../../../firebase.json)

---

## 1. Verified 6-Scenario Compatibility & Rollback Reproduction

All 6 scenarios from Phase 3B.7 Section 4 were tested empirically against real Firestore Rules inside the local Emulator ([`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts) + direct `rebirth-os-3b7-stagea` Emulator probes):

| # | Scenario | Result Verified | Exact Evidence |
| :---: | :--- | :---: | :--- |
| **1** | **Old `2feb021` Hosting + Stage A Expand Rules** | **COMPATIBLE** *(with email caveat)* | `expandContractCompatibility.test.ts` Test 1 (old signup + legacy 1-doc passport allowed) + **`P10_full_5doc_2feb021_passport_batch_on_StageA` -> `ALLOWED`** (5-doc `writeBatch` matches live `2feb021` `passportService.ts` exactly). *Caveat:* Legacy `2feb021` clients writing an email in `resourceTitle`/`location` will be rejected by Stage A's email check (`L443`/`L480`). |
| **2** | **New Phase 3B.6 Hosting + Stage A Expand Rules** | **COMPATIBLE** | `expandContractCompatibility.test.ts` Test 1 (`new-3b6-user` `policyAcceptances` atomic batch + `resourcePassportLocks` + `passports` atomic create allowed; duplicate against locked resource blocked). |
| **3** | **New Phase 3B.6 Hosting + Stage D Strict Rules** | **COMPATIBLE** | `firestore.rules.test.ts` (`21/21` passed) + `expandContractCompatibility.test.ts` Test 2 (passes once existing passports have lock docs). |
| **4** | **Old `2feb021` Hosting + Stage D Strict Rules** | **INCOMPATIBLE (FAILS)** | `expandContractCompatibility.test.ts` Test 2 (`old-late-user` DENIED) + **`P11a_2feb021_passport_on_StageD_expected_DENIED` -> `DENIED`** (`permission-denied @ L340`). |
| **5** | **New Phase 3B.6 Hosting + Live `2feb021` Rules** | **INCOMPATIBLE (FAILS)** | `expandContractCompatibility.test.ts` Test 3 (`git show 2feb021:firebase/firestore.rules` denies `policyAcceptances` batches, `resourcePassportLocks`, and `stakeholderInterviews`). |
| **6** | **Rollback `Stage D Strict -> Stage A Expand -> 2feb021 Hosting`** | **SAFE WHEN ORDERED** | **`P11b_2feb021_passport_after_StageD_to_StageA_rollback` -> `ALLOWED`**: Switching Rules back from Stage D Strict to Stage A Expand immediately restores `2feb021` legacy passport issuance cleanly before rolling back Hosting. |

---

## 2. Contingency & Failure-Mode Assessment

1. **Stage A Rules deploy succeeds, Stage B Hosting deploy fails:** **Safe.** Live `2feb021` clients continue operating under Stage A (`P10` verified), while new tenant/impact/partner security checks (`C-6`, `C-1`, `C-2`, `F-1`) remain active.
2. **Stage B Hosting deploy succeeds, Stage C audit discovers duplicate legacy passports:** **Managed (Stay on Stage A).** System remains healthy on Stage A + Phase 3B.6 Hosting (all new passports get locks; locked resources block duplicates); operator stays on Stage A while resolving legacy duplicates offline.
   - **Pre-Stage-C Blocker Found:** [`planPassportLockBackfill()`](../../../../src/domain/passportLockMigration.ts#L29-L83) must be hardened first (`DOM_P6` locked duplicate/mismatch blindness, `DOM_P7` non-deterministic sorting, `DOM_P7b` malformed record ingestion) and an authorised Stage C execution script/procedure added cleanly.
3. **Stage C backfill partially completes / interrupted:** **Idempotent in concept**, provided Stage C scans both existing locks and passports (`alreadyLocked` skipped); note current `Set`-based signature would silently ignore duplicates if a lock was partially written for one of two pre-existing duplicate passports (`DOM_P6`).
4. **Stage D Rules deploy fails:** **Safe.** Production remains protected under Stage A Expand while investigating deploy failure.
5. **Hosting rollback required AFTER Stage D Contract deployed:** **CRITICAL RULE — Never roll back Hosting directly while Stage D Strict Rules are active** (breaks `2feb021` signup & passport issuance, `P11a`). **Mandatory order:** Deploy Stage A Expand Rules FIRST -> verify live -> then roll back Hosting to `2feb021`.
6. **File-Path Packaging Operational Risk (`firebase.json`):** [`firebase.json`](../../../../firebase.json#L3) hardcodes `"rules": "firebase/firestore.rules"`, whereas Stage A currently lives at [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) (not `firebase/`). An explicit operator swap/verify checklist is required so `firebase deploy --only firestore:rules` does not accidentally push Stage D rules prematurely during Stage A.
