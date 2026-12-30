# REBIRTH OS — Phase 3B.11: Production Compatibility & Rollback Audit (`2feb021`)

**Audit Date (UTC):** `2026-12-12T21:40Z`  
**Live Production Baseline Inspected:** `2feb021b41c02c3e832112eb8378da95ab65c7e8` (`https://rebirth-os.web.app`, untouched)  
**Stage A Expand Rules Inspected:** [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand)  
**Overall Disposition:** **`FAILED`** *(Critical Stage A backward-compatibility defect **`AUD-3B11-1`** found against real `2feb021` `adminReviewImpactRecord()` writes)*

---

## 1. Compatibility Matrix vs Actual `2feb021` Client Source

| Live `2feb021` Client Operation | Expected in Stage A (`STAGE_A_RULES`) | Verified Result Against `firestore.rules.stageA-expand` | Status |
| :--- | :---: | :--- | :---: |
| **`2feb021` User Signup** (`no termsAcceptedAt`) | ALLOWED | `ALLOWED` (`expandContractCompatibility.test.ts` Test 1) | **VERIFIED** |
| **`2feb021` 5-Doc Passport Issuance** (no `resourcePassportLocks`) | ALLOWED | `ALLOWED` (`expandContractCompatibility.test.ts` Test 1) | **VERIFIED** |
| **`2feb021` `adminReviewImpactRecord()`** (`reviewedAt: now` ISO string, `reviewHistory[0].reviewedAt: now` ISO string) | ALLOWED *(Required during Stage A->B transition AND after `ROLLBACK_HOSTING` back to `2feb021`)* | **`DENIED:permission-denied`** (`L789`: `request.resource.data.reviewedAt == request.time` and `reviewedAt is timestamp`) | **`FAILED` (`AUD-3B11-1`)** |
| **Phase 3B.10 Clients vs Live `2feb021` Rules** (Deploying Hosting before Stage A Rules) | DENIED *(proves Stage A MUST precede Stage B)* | `DENIED` (`expandContractCompatibility.test.ts` Test 3) | **VERIFIED** |

---

## 2. Detailed Impact of `AUD-3B11-1` (P1/P2 Release Compatibility Defect)

- Direct inspection of `git show 2feb021:src/services/adminService.ts` confirmed live `2feb021` writes `reviewedAt: new Date().toISOString()` on both the parent `impactRecords` document and inside `reviewHistory[last].reviewedAt`.
- Because [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) was mirrored strictly with the new `RT-IMP-1` `Timestamp` / `request.time` rules *without* a Stage A backward-compatibility bridge for `2feb021` impact reviews:
  1. During the deployment window between **Stage A (`STAGE_A_RULES`)** and **Stage B (`STAGE_B_HOSTING`)**, platform admin impact reviews on live `2feb021` Hosting will fail with `PERMISSION_DENIED`.
  2. During an emergency **Rules-first Rollback (`ROLLBACK_TO_STAGE_A` -> `ROLLBACK_HOSTING` back to `2feb021`)**, restored `2feb021` Hosting will be unable to approve, request correction on, or reject impact records until Stage B/new Hosting is re-deployed!

---

## 3. Recommended Stage A Bridge for Next Remediation Phase (`Phase 3B.12`)

Add a documented Stage A Expand compatibility bridge strictly inside [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) (kept strictly absent from Stage D [`firebase/firestore.rules`](../../../../firebase/firestore.rules)) permitting `2feb021`'s ISO string `reviewedAt` ONLY when paired with valid `List.concat()` ordered append & immutable `measuredWeightGrams` — restoring full Stage A->B transition and rollback compatibility without weakening Stage D Strict enforcement.
