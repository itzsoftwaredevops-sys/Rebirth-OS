# Phase 3B.12 — AUD-3B11-3: Rollback State Machine & CLI Hardening

**Mode:** Local remediation only · **HEAD:** `138c5c5` · **Live production:** `2feb021` (unchanged)
**Status:** FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION

## 1. Original defect
- `ROLLBACK_HOSTING` was accepted when `completedStages` contained `STAGE_D_STRICT_RULES` without a later `ROLLBACK_TO_STAGE_A`. That would put `2feb021` Hosting in front of Stage D rules.
- The CLI accepted unknown or duplicate flags and allowed `--emit-config firebase.json`.

## 2. Remediation
Files: [`scripts/deploy-preflight-core.mjs`](../../../../scripts/deploy-preflight-core.mjs), [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs).

- `validateStageSequence(completedStages, targetStage, activeRulesStage)`:
  - rejects unknown and duplicate stages;
  - enforces causal order (B after A, C-inventory after B, C-backfill after C-inventory, D after A/B/C);
  - derives the active rules stage from history and rejects a contradicting `--active-rules-stage`;
  - blocks `ROLLBACK_HOSTING` when Stage D was completed without a subsequent `ROLLBACK_TO_STAGE_A`, or when the effective active rules are not Stage A.
- `parsePreflightCliArgs(argv)` rejects unknown flags, duplicate flags, missing values, and positional arguments.
- `validateEmitConfigDestination()` refuses protected repository files (including `firebase.json` and `.firebaserc`) and path traversal. It also refuses existing files unless `--allow-overwrite-generated` is given.

## 3. Evidence
Unit tests ([`tests/unit/deployPreflight.test.ts`](../../../../tests/unit/deployPreflight.test.ts), describe `AUD-3B11-3 ...`): contradictory rollback, out-of-order/duplicate history, CLI flag rejection, emit-config destination, wrong rules path / missing approval / dirty tree. All passed in the final run.

Local dry-run CLI checks (no deployment, no files written):

| Command | Observed | Exit |
| :--- | :--- | :---: |
| `node scripts/deploy-preflight.mjs --unknown x` | `[FAIL] CLI argument syntax valid: Unknown CLI flag: "--unknown".` → `BLOCKED (FAIL-CLOSED) — 4/9 checks passed` | 1 |
| `node scripts/deploy-preflight.mjs --stage STAGE_A_RULES --emit-config firebase.json` | `[FAIL] Generated config destination path safe: Refusing to write generated config over protected repository path "firebase.json"` → `BLOCKED — 7/11` | 1 |
| `node scripts/deploy-preflight.mjs --stage STAGE_A_RULES --baseline 2feb021 --operator-approval DRYRUN-LOCAL-ONLY` | 9/10 passed, including Stage A rules marker verification. The only failure is `Working tree clean before production stage: 41 dirty path(s) present` | 1 |

`git status --short firebase.json .firebaserc` printed nothing afterwards, so neither protected file was modified.

## 4. Limitations
`completedStages` is operator-supplied. The state machine checks that the history is internally consistent; it cannot query Firebase for the rules actually deployed.
