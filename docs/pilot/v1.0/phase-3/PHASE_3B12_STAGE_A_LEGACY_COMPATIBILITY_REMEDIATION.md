# Phase 3B.12 — AUD-3B11-1: Stage A Compatibility with Live `2feb021` Hosting

**Mode:** Local remediation only · **HEAD:** `138c5c5` · **Live production:** `2feb021` (unchanged)
**Status:** FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION

## 1. Original defect
Live `2feb021` `adminReviewImpactRecord()` writes an ISO-string `reviewedAt` on the parent `impactRecords` document and inside each `reviewHistory[]` entry. Inspection of `git show 2feb021:src/services/adminService.ts` confirmed this. The Phase 3B.10 Stage A rules required `reviewedAt == request.time`, so live admin impact reviews would have been denied during the Stage A → Stage B window and after `ROLLBACK_HOSTING`.

## 2. Remediation
File: [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand)

- The `impactRecords` update rule now has two mutually exclusive branches:
  1. **New-client branch:** `latestReviewEventId` is present. It mirrors Stage D exactly: an atomic `reviewEvents/{id}` document, `reviewedAt == request.time`, anti-replay check, and a strict 5-key history entry.
  2. **Legacy `2feb021` branch:** applies only when `!('latestReviewEventId' in request.resource.data)`. It requires a platform admin who is not the record's actor, an ISO-UTC `reviewedAt` string, unchanged submission/measurement/evidence fields, an append-only `List.concat()` prefix, and an exact 5-key legacy entry map (`decision`, `reviewerUid`, `rationale`, `verifiedWeightGrams`, `reviewedAt`) whose `reviewerUid` equals the caller.
- Stage A keeps `allow list` on `publicPassports/{num}/events` so the live `2feb021` public timeline (`getDocs`) keeps working during Stage A and after `ROLLBACK_TO_STAGE_A`.
- Stage D ([`firebase/firestore.rules`](../../../../firebase/firestore.rules)) has **no** legacy branch.
- `detectRulesStageMarkers()` checks the legacy impact bridge marker, so preflight cannot treat a file without this bridge as Stage A.

## 3. Compatibility matrix (Emulator-proven)
Test: [`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts) — `AUD-3B11-1 & AUD-3B11-5: proves full Stage A / Stage D / Rollback compatibility matrix for 2feb021 vs Phase 3B.12 clients`.

| # | Client payload | Rules | Expected | Result |
| :---: | :--- | :--- | :---: | :---: |
| 1 | Exact `2feb021` impact review (ISO `reviewedAt`, legacy 5-key entry) | Stage A | ALLOWED | PASS |
| 1b | `2feb021`-style payload with forged `reviewerUid` in history | Stage A | DENIED | PASS |
| 2 | Phase 3B.12 atomic `reviewEvents` batch | Stage A | ALLOWED | PASS |
| 3 | Phase 3B.12 atomic `reviewEvents` batch | Stage D | ALLOWED | PASS |
| 4 | Exact `2feb021` impact review | Stage D | DENIED | PASS |
| 5 | `2feb021` public event `getDocs` list (Stage A / `ROLLBACK_TO_STAGE_A` rules) | Stage A | ALLOWED | PASS |

`ROLLBACK_TO_STAGE_A` deploys the same `firestore.rules.stageA-expand` file, so rows 1 and 5 also cover the rollback rules state.

The final `npm run test:rules` run: 2/2 files, 28/28 tests passed, exit code 0.

## 4. Limitations
- The legacy branch accepts a client-supplied ISO timestamp, which was the existing `2feb021` behaviour. Its trust level is no higher than live production today. It is removed at Stage D.
- These are Emulator results only. Nothing was deployed.
