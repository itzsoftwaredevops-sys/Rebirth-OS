# Phase 3B.13 — Independent Audit: Rollback State Machine & CLI (`AUD-3B11-3`)

**Mode:** Strict Independent Audit (Read-Only) · **HEAD:** `138c5c5` · **Live Production:** `2feb021` (unchanged)
**Verdict on `AUD-3B11-3`:** **VERIFIED** (with one operational path note on `--emit-config` in subdirectories)

## 1. Code Inspected
- [`scripts/deploy-preflight-core.mjs`](../../../../scripts/deploy-preflight-core.mjs): `validateStageSequence()` (L326–425), `parsePreflightCliArgs()` (L463–516), `validateEmitConfigDestination()` (L535–556), `generateStageFirebaseConfig()` (L430–444), `evaluateDeploymentPreflight()` (L561–797).
- [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs) (L1–94).

## 2. Independent Probe Results (`probe_preflight.mjs`)

### A. Rollback State Machine & Stage Prerequisites (24 Probes — 24/24 PASS)
- `ROLLBACK_HOSTING` after `STAGE_D_STRICT_RULES` without subsequent `ROLLBACK_TO_STAGE_A`: **REJECTED**, including when caller attempts to forge `activeRulesStage: 'STAGE_A_RULES'`.
- `ROLLBACK_HOSTING` after `STAGE_D_STRICT_RULES` -> `ROLLBACK_TO_STAGE_A`: **ACCEPTED**.
- `ROLLBACK_HOSTING` with empty history and no `activeRulesStage`: **REJECTED**.
- Out-of-order history (`STAGE_B_HOSTING` before `STAGE_A_RULES`), duplicate stages, unknown stages, non-array history, and contradictory `activeRulesStage` vs derived history: **ALL REJECTED**.
- All 7 stages with empty history: only `STAGE_A_RULES` and `ROLLBACK_TO_STAGE_A` pass; `STAGE_B_HOSTING`, `STAGE_C_READ_ONLY_INVENTORY`, `STAGE_C_AUTHORISED_BACKFILL`, `STAGE_D_STRICT_RULES`, and `ROLLBACK_HOSTING` all **BLOCKED** fail-closed.
- Missing `--operator-approval`, dirty tree on mutating stages, wrong project, wrong baseline, non-`main` branch, extra `firebase.json` target (`functions`), and missing `dist/index.html` on Stage B: **ALL BLOCKED**.

### B. CLI Argument Parsing (12 Probes — 12/12 PASS)
- Unknown flag (`--force`), duplicate `--stage`, duplicate `--allow-overwrite-generated`, missing value at end (`--stage`), missing value followed by flag (`--stage --project rebirth-os`), stray positional argument (`STAGE_A_RULES`), `--flag=value` syntax, single-dash `-s`, and `--allow-overwrite-generated yes`: **ALL REJECTED**.
- Empty value (`--stage ''`) is then **BLOCKED** by `evaluateDeploymentPreflight()`.

### C. `--emit-config` Destination & Config Immutability (21 Probes — 21/21 PASS)
- Blocked: `firebase.json`, `FIREBASE.JSON`, `./firebase.json`, `.firebaserc`, `package.json` (even with `--allow-overwrite-generated`), `tsconfig.json`, `../evil.json`, `..\x.json`, `C:/Windows/Temp/x.json`, `firebase/stage.json`, `src/stage.json`, `.tmp/stage.txt`, `.`, and existing `.tmp/existing.json` without `--allow-overwrite-generated`.
- Allowed: fresh `.tmp/__audit_probe_never_written.json` and existing generated `.json` with `--allow-overwrite-generated`.
- `generateStageFirebaseConfig()` deep-clones `baseFirebaseJson` without mutating the original object; `firebase.json` and `.firebaserc` remain unmodified on disk.

## 3. Operational Nuance (Informational)
`generateStageFirebaseConfig()` preserves workspace-root relative paths (`"rules": "docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand"`, `"indexes": "firebase/firestore.indexes.json"`, `"public": "dist"`). Operators invoking `npx firebase deploy --config <path>` should place the generated file in the workspace root (e.g., `.firebase.stageA.generated.json`) rather than a nested subdirectory like `.tmp/`, or verify Firebase CLI relative path resolution before execution.

## 4. Assessment
`AUD-3B11-3` is **VERIFIED**.
