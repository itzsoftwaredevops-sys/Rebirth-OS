# Phase 3B.12 — AUD-3B11-2: Fail-Closed Backfill Preflight Remediation

**Mode:** Local remediation only · **Branch:** `main` · **HEAD:** `138c5c5747fe3b35d01a30861aba945d3dd9d3a3` · **Live production:** `2feb021` (unchanged)
**Status:** FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION

## 1. Original defect (Phase 3B.11)
`evaluateDeploymentPreflight()` accepted raw `scanPassportLockInventory()` output containing unresolved quarantine items on `STAGE_C_AUTHORISED_BACKFILL`, because missing flat counters were defaulted with `?? 0` and `plan.summary` was ignored.

## 2. Remediation
File: [`scripts/deploy-preflight-core.mjs`](../../../../scripts/deploy-preflight-core.mjs) (types in [`deploy-preflight-core.d.mts`](../../../../scripts/deploy-preflight-core.d.mts)).

- New canonical validator `validateInventoryReportForPreflight(raw)` is called at the preflight boundary for `STAGE_C_AUTHORISED_BACKFILL` and `STAGE_D_STRICT_RULES`.
- It rejects (fail-closed):
  - non-object / array / `null` input and unknown shapes;
  - `completed !== true`, `failedPages !== 0`, `skippedRecords !== 0`, and any status other than `COMPLETE` / `COMPLETE_EMPTY`;
  - `plan.inventoryComplete !== true`, `plan.eligibleForBackfill !== true`, missing `plan.summary`;
  - any missing or non-integer counter in `REQUIRED_NESTED_SUMMARY_KEYS` or `REQUIRED_FLAT_REPORT_KEYS` (no `?? 0` fallback — a missing counter is never read as zero);
  - contradictions between array lengths and summary counts (`quarantine`, `duplicateConflicts`, `malformedRecords`, `readyToBackfill`);
  - contradictions between top-level flat counters and nested `plan.summary` counters.
- A separate check, "Zero unresolved passport lock conflicts or quarantine records", requires `unresolvedConflictTotal === 0` (quarantine + duplicate passports + duplicate locks + conflicting mappings + malformed + missing resources).
- `STAGE_D_STRICT_RULES` additionally requires `readyToBackfillCount === 0`.
- `STAGE_C_READ_ONLY_INVENTORY` still does not require an inventory report, so it stays separate from backfill authorisation.
- No caller-controlled flag skips the validator.

## 3. Related defect found during verification
`detectRulesStageMarkers()` detected the Stage A signup bridge with a plain substring match on `!('termsAcceptedAt' in request.resource.data)`. That text also appears inside `preservesOriginalTermsAcceptedAt()` in **both** rule files, so Stage D rules were never recognised as Stage D (`isStageD=false`). The detection is now a regex anchored to the `allow create:` OR-branch. Observed after the fix:

| Rules file | `isStageA` | `isStageD` |
| :--- | :---: | :---: |
| `docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand` | `true` | `false` |
| `firebase/firestore.rules` | `false` | `true` |

## 4. Test evidence
[`tests/unit/deployPreflight.test.ts`](../../../../tests/unit/deployPreflight.test.ts), describe block `AUD-3B11-2 Fail-closed backfill preflight inventory validation`:
- BLOCKS the exact raw scanner output with 1 quarantine item on `STAGE_C_AUTHORISED_BACKFILL`.
- Rejects conflicts present only in `plan.summary`, missing summary/counters, contradictory counts, `INCOMPLETE_ERROR`, and unsupported shapes.
- Accepts a valid `COMPLETE_EMPTY` inventory and a valid complete zero-conflict inventory (this test failed before the §3 marker fix and passes after it).

The final `npm run test` run: 19/19 files, 113/113 tests passed, exit code 0. See [`PHASE_3B12_TEST_ASSURANCE_REPORT.md`](PHASE_3B12_TEST_ASSURANCE_REPORT.md).

## 5. Limitations
- The validator has been exercised only with synthetic fixtures. No production inventory has been produced or scanned.
- Phase 3B.13 must verify this independently.
