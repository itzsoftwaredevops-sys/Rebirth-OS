# REBIRTH OS — Phase 3B.11: Deployment Stage Guardrail Audit (`RT-OPS-1`)

**Audit Date (UTC):** `2026-12-12T21:40Z`  
**Inspected Files:** [`scripts/deploy-preflight-core.mjs`](../../../../scripts/deploy-preflight-core.mjs), [`scripts/deploy-preflight-core.d.mts`](../../../../scripts/deploy-preflight-core.d.mts), [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs), [`firebase.json`](../../../../firebase.json), [`tests/unit/deployPreflight.test.ts`](../../../../tests/unit/deployPreflight.test.ts)  
**Overall Disposition:** **`FAILED`** *(on P1 schema fail-open `AUD-3B11-2`)* / **`PARTIALLY VERIFIED`** *(core stage matrix)*

---

## 1. Independent Findings (`AUD-3B11-2` & `AUD-3B11-3`)

### Finding `AUD-3B11-2` — **P1 Deploy Gate Bypass (`FAILED`):** Inventory Report Schema Fail-Open
- **Evidence Tested:** Passed a genuine `PassportLockInventoryScanResult` returned by `scanPassportLockInventory()` (containing `1` unresolved quarantine item at `scanWithConflicts.plan.quarantine.length === 1`, `completed: true`, `failedPages: 0`, `skippedRecords: 0`) directly into `evaluateDeploymentPreflight()` for `STAGE_C_AUTHORISED_BACKFILL`.
- **Observed Result:** `AUD_OPS_1_backfillPassedWithConflicts: true` (**`ok: true`!**).
- **Root Cause:** `scripts/deploy-preflight-core.mjs` L308–316 reads `inv.quarantineCount ?? 0`, `inv.duplicateConflictCount ?? 0`, and `inv.malformedCount ?? 0` using `?? 0` fallback defaults instead of failing closed when explicit numeric properties are absent OR reading `inv.plan.summary.quarantineCandidates` from `scanPassportLockInventory()` output! Consequently, passing raw scanner output into preflight bypasses Stage C conflict/quarantine checks (`STAGE_D_STRICT_RULES` only failed because `readyToBackfillCount` defaulted to `?? 1`).

### Finding `AUD-3B11-3` — **P2 Contradictory Rollback & CLI Overwrite/Flag Hazards (`PARTIALLY VERIFIED`):**
1. **Contradictory Rollback Stage History (`AUD_OPS_3_contradictRollbackPassed: true`):** Calling `evaluateDeploymentPreflight()` with `stage: 'ROLLBACK_HOSTING'`, `completedStages: ['STAGE_A_RULES', 'STAGE_B_HOSTING', 'STAGE_D_STRICT_RULES']` (omitting `ROLLBACK_TO_STAGE_A` after Stage D), and `activeRulesStage: 'STAGE_A_RULES'` returned **`ok: true`**. If `STAGE_D_STRICT_RULES` was reached, preflight must mandate `ROLLBACK_TO_STAGE_A` in `completedStages` too!
2. **CLI Destructive Overwrite & Flag Parsing Risks (`scripts/deploy-preflight.mjs`):**
   - `--emit-config firebase.json` is not rejected, letting an operator overwrite the tracked [`firebase.json`](../../../../firebase.json) in place.
   - Repeated CLI flags (e.g. two `--stage` arguments) silently take the last value; unknown/misspelled flags (e.g. `--stag STAGE_D_STRICT_RULES` or `--aprove`) are silently ignored rather than failing closed.

---

## 2. Verified Guardrails (Passed Adversarial Challenge)

- Missing or unknown `--stage` never defaults to Stage D (fails closed cleanly).
- Wrong `--project`, wrong `--baseline`, mismatched `--rules-file` bridge content, missing operator approval, dirty working tree on mutating stages, Stage D without Stage B/C, and `ROLLBACK_HOSTING` with `activeRulesStage: 'STAGE_D_STRICT_RULES'` all fail closed.
- [`generateStageFirebaseConfig()`](../../../../scripts/deploy-preflight-core.mjs) preserves [`firebase.json`](../../../../firebase.json) in memory (`deployPreflight.test.ts` `8/8` passed).

---

## 3. Required Phase 3B.12 Remediation

1. Require `scanPassportLockInventory().plan.summary` (or fail closed when top-level counts are missing — never `?? 0`) in `evaluateDeploymentPreflight()`.
2. Block `ROLLBACK_HOSTING` whenever `completedStages` includes `STAGE_D_STRICT_RULES` without `ROLLBACK_TO_STAGE_A`.
3. Reject `--emit-config` targeting `firebase.json` (or `.firebaserc`), reject duplicate flags, and fail closed on unknown CLI flags.
