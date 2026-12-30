# Phase 3B.13 — Independent Audit: Backfill Preflight (`AUD-3B11-2`)

**Mode:** Strict Independent Audit (Read-Only) · **Branch:** `main` · **HEAD:** `138c5c5747fe3b35d01a30861aba945d3dd9d3a3` · **Live Production:** `2feb021b41c02c3e832112eb8378da95ab65c7e8` (unchanged)
**Verdict on `AUD-3B11-2`:** **VERIFIED** (with P3 provenance hardening note `AUD-3B13-4`)

## 1. Scope & Method
Inspected [`scripts/deploy-preflight-core.mjs`](../../../../scripts/deploy-preflight-core.mjs) (`validateInventoryReportForPreflight()`, `evaluateDeploymentPreflight()`) and [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs), and executed 37 independent adversarial probes against `evaluateDeploymentPreflight()` without modifying repository code.

## 2. Adversarial Probe Results

| Probe Category | Cases Tested | Outcome |
| :--- | :---: | :---: |
| Exact Phase 3B.11 failing shape (raw scanner output with 1 quarantine item, no flat counters) | 2 | **BLOCKED** |
| Nested-only conflicts (`plan.summary.conflictingMappings=1`, `plan.summary.duplicateLocks=2`) | 2 | **BLOCKED** |
| Missing `plan.summary` or missing individual nested counters (`quarantineCandidates`, `conflictingMappings`) | 3 | **BLOCKED** |
| Flat missing counter (`duplicateLocksCount`), string `"0"`, negative `-1`, float `0.5` | 4 | **BLOCKED** |
| Contradictory top-level vs nested counts (top zero/nested non-zero and vice versa) | 2 | **BLOCKED** |
| Flat `duplicateLocksCount=2`, `conflictingMappingsCount=1` | 2 | **BLOCKED** |
| Incomplete scans (`completed=false`, `failedPages=1`, missing `skippedRecords`, `INCOMPLETE_ERROR`, `FAILED_REPEATED_CURSOR`) | 5 | **BLOCKED** |
| Contradictory planner flags (`plan.inventoryComplete=false`, `plan.eligibleForBackfill=false`, `summary.inventoryComplete=false`, `quarantine.length != quarantineCandidates`) | 4 | **BLOCKED** |
| Unsupported shapes (`null`, `[]`, `'COMPLETE'`, `{ arbitrary: true }`, `plan: []`) | 5 | **BLOCKED** |
| Stage D with `readyToBackfillCount=1` | 1 | **BLOCKED** |
| Valid controls (`COMPLETE_EMPTY` raw scan; clean zero-conflict flat summary; Stage D with zero backfill) | 3 | **PASS_GATE** |

- `STAGE_C_READ_ONLY_INVENTORY` remains decoupled from `STAGE_C_AUTHORISED_BACKFILL` (`mutatesProduction: false`, no backfill inventory gate).
- No `?? 0` fallback remains in `validateInventoryReportForPreflight()`.

## 3. Residual Finding (`AUD-3B13-4`, P3)
Three provenance/consistency edge cases currently return `PASS_GATE`:
1. A hand-crafted flat JSON object omitting `plan` and `status` passes if all 7 flat counters are `0` and `completed=true, failedPages=0, skippedRecords=0`.
2. A raw scan object where `plan.quarantine` was stripped (`undefined`) while `plan.summary.quarantineCandidates === 0` passes because array-length parity is only checked when `Array.isArray(plan.quarantine)`.
3. `status: 'COMPLETE_EMPTY'` claiming `totalDocumentsScanned: 500` passes without flagging the contradiction.

## 4. Assessment
`AUD-3B11-2` is **VERIFIED**: the P1 fail-closed defect is closed and the exact Phase 3B.11 failing input is blocked. `AUD-3B13-4` is logged as P3 for optional hardening in a future remediation phase.
