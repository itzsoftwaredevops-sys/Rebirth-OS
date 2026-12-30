# REBIRTH OS — Phase 3B.10: Stage A / B / C / D Deployment Guardrails (`RT-OPS-1`)

**Date (UTC):** `2026-12-12T21:05Z`  
**Finding ID:** `RT-OPS-1` *(related to `H-1` / `F-05`)*  
**Original Severity:** **P1 Deployment Blocker**  
**Status:** **`FIXED LOCALLY`**

---

## 1. Root Cause

[`firebase.json`](../../../../firebase.json#L3) points directly to Stage D Strict Rules (`firebase/firestore.rules`) for local development, while [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs) previously validated outdated v0.9.3 gate markdown strings with zero stage selection, zero Stage A/D bridge verification, zero Stage C inventory checks, and zero Hosting-rollback protection.

---

## 2. Files & Functions Changed

- [`scripts/deploy-preflight-core.mjs`](../../../../scripts/deploy-preflight-core.mjs) & [`scripts/deploy-preflight-core.d.mts`](../../../../scripts/deploy-preflight-core.d.mts):
  - Defined explicit metadata (`DEPLOYMENT_STAGES`) for all `7` stages: `STAGE_A_RULES`, `STAGE_B_HOSTING`, `STAGE_C_READ_ONLY_INVENTORY`, `STAGE_C_AUTHORISED_BACKFILL`, `STAGE_D_STRICT_RULES`, `ROLLBACK_TO_STAGE_A`, and `ROLLBACK_HOSTING`.
  - Implemented fail-closed [`evaluateDeploymentPreflight()`](../../../../scripts/deploy-preflight-core.mjs) and non-destructive [`generateStageFirebaseConfig()`](../../../../scripts/deploy-preflight-core.mjs).
- [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs): CLI entry point consuming `--stage`, `--project`, `--baseline`, `--completed-stages`, `--active-rules-stage`, `--inventory-report`, `--operator-approval`, `--rules-file`, `--emit-config`, and `--commit`, leaving [`firebase.json`](../../../../firebase.json) untouched.
- [`tests/unit/deployPreflight.test.ts`](../../../../tests/unit/deployPreflight.test.ts): Unit suite (`8/8` passed) validating core evaluator & config generator logic directly.

---

## 3. Stage Matrix & Fail-Closed Guardrails

| Stage ID | Rules File / Target | Hosting Source | Required Preceding Stage(s) | Mutates Prod? | Rollback Procedure |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `STAGE_A_RULES` | `docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand` | None | None | Yes | Redeploy `2feb021` Rules before Stage B |
| `STAGE_B_HOSTING` | None | `dist` | `STAGE_A_RULES` | Yes | Confirm Stage A active -> Hosting rollback to `2feb021` |
| `STAGE_C_READ_ONLY_INVENTORY` | None | None | `STAGE_A_RULES`, `STAGE_B_HOSTING` | **No** | Read-only; no mutation |
| `STAGE_C_AUTHORISED_BACKFILL` | None | None | `STAGE_A`, `STAGE_B`, `STAGE_C_READ_ONLY_INVENTORY` | Yes | Idempotent lock creation; Stage A preserves compat |
| `STAGE_D_STRICT_RULES` | `firebase/firestore.rules` | None | `STAGE_A`, `STAGE_B`, `STAGE_C_READ_ONLY_INVENTORY` (+ zero pending backfills/conflicts) | Yes | Execute `ROLLBACK_TO_STAGE_A` before any Hosting rollback |
| `ROLLBACK_TO_STAGE_A` | `docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand` | None | Rules-first rollback | Yes | Verify Stage A active before `ROLLBACK_HOSTING` |
| `ROLLBACK_HOSTING` | None | `previous-release:2feb021` | `activeRulesStage` must equal `STAGE_A_RULES` or `ROLLBACK_TO_STAGE_A` | Yes | Verify `https://rebirth-os.web.app` serves `2feb021` on Stage A |

---

## 4. Adversarial Test Scenario & Actual Results

- [`tests/unit/deployPreflight.test.ts`](../../../../tests/unit/deployPreflight.test.ts) (`8/8` passed) verified:
  - Valid `STAGE_A_RULES` and `STAGE_B_HOSTING` approvals plus non-destructive `generateStageFirebaseConfig()` preserving [`firebase.json`](../../../../firebase.json).
  - Fail-closed rejection on missing/invalid stage (never defaults to Stage D), wrong project, wrong baseline, Stage D before Stage B, Stage D before complete inventory, incomplete inventory, unresolved conflicts, missing operator approval, mismatched/swapped Rules file bridges, dirty working tree, and `ROLLBACK_HOSTING` blocked while Stage D active vs permitted after `ROLLBACK_TO_STAGE_A`.
- Direct CLI dry-run executed (`npm run deploy:preflight -- --stage STAGE_A_RULES --project rebirth-os --baseline 2feb021 --operator-approval OP-DRY-RUN`): verified `9/10` stage/project/baseline/approval/Rules-bridge checks `[PASS]` and `[FAIL] Working tree clean` (`BLOCKED (FAIL-CLOSED)`, Exit `1`) because local workspace holds uncommitted changes.

---

## 5. Remaining Limitation

No Firebase deployment commands were executed in Phase 3B.10; operator stage execution remains gated behind independent Phase 3B.11 audit and clean-tree release branch preparation.
