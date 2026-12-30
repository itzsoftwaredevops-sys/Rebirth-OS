# REBIRTH OS — Phase 3B.9: Expand-Contract Deployment Compatibility Audit (`H-1`, `F-05`)

**Audit Date (UTC):** `2026-12-12T19:16Z`  
**Live Production Commit:** `2feb021b41c02c3e832112eb8378da95ab65c7e8`  
**Stage A Expand Rules:** [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand)  
**Stage D Strict Rules:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules)  
**Deployment Config & Preflight:** [`firebase.json`](../../../../firebase.json), [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs#L1-L116)

---

## 1. Stage A vs Stage D Structural Diff Verification

Direct comparison (`git diff --no-index docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand firebase/firestore.rules`) confirmed **only two intentional Stage A compatibility bridges** differentiate Stage A from Stage D:
1. `users/{uid}` `allow create`: Stage A permits legacy `2feb021` registration payloads without `termsAcceptedAt` (`!('termsAcceptedAt' in request.resource.data)`), whereas Stage D enforces `policyAcceptances` atomic acceptance on every signup.
2. `passports/{passportId}` `allow create`: Stage A permits `!existsAfter(resourcePassportLocks/$(resourceId))` for legacy `2feb021` clients that do not write lock docs yet, whereas Stage D requires `existsAfter(...)` lock enforcement.

All Phase 3B.8 security fixes (`ADV-1`–`ADV-7`, `hasNoPublicPiiPattern` `(?s)`, `isNotIndependentlyVerified`) are identically present in both `firestore.rules.stageA-expand` and `firebase/firestore.rules`.

---

## 2. Live Compatibility & Rollback Emulator Proofs (`expandContractCompatibility.test.ts` — `3/3` Passing)

1. **Stage A Supporting Dual Clients (`2feb021` Legacy + Phase 3B.6/3B.8 Clients):** Passed (`896ms`).
2. **Fail-Closed Negative Proof (`2feb021` Live Rules vs New Clients):** Proved new Phase 3B.6/3B.8 clients **FAIL** against `2feb021` Rules unless Stage A Expand deploys first (`1565ms`).
3. **Disposable Lock Backfill & Stage D Rollback Proof (`Stage D -> Stage A`):** Simulated idempotent backfill, duplicate quarantine, Stage D verification, and rollback back to Stage A cleanly (`1982ms`).

---

## 3. Operational Pre-Deploy Blocker Found (`RT-OPS-1` & `RT-MIG-1`)

Inspection of [`firebase.json`](../../../../firebase.json#L3) and [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs#L1-L116) identified concrete rollout tooling hazards that prevent unconditional `A` readiness:
1. **`firebase.json` Hardcodes Stage D Rules (`L3`):** `"rules": "firebase/firestore.rules"`. If an operator accidentally runs `firebase deploy --only firestore:rules` before Stage A swap / Hosting rollout / Stage C lock backfill, **live `2feb021` users would immediately experience broken signups and passport issuances** unless Stage A is swapped in first or `firebase.json` explicitly targets Stage A for Stage 1 deploy.
2. **Legacy Preflight Checks (`scripts/deploy-preflight.mjs`):** Checks old v0.9.3 gate docs (`docs/pilot/v1.0/FINAL_PRE_DEPLOYMENT_SECURITY_GATE.md`), `.env.local`, and `dist/index.html`, with **zero checks** for:
   - Whether Stage A Expand vs Stage D Contract is currently referenced by `firebase.json`
   - Whether Stage C `planPassportLockBackfill()` completed with zero `readyToBackfill` / unquarantined duplicates
   - Whether Phase 3B.9 gate status allows deployment.
3. **Firebase Spark Constraints & Rollback (`H-1`):** Compatible with Spark `$0/month` (no Cloud Functions, zero index changes required, Hosting-only rollback or `Stage D -> Stage A` Rules rollback verified).

---

## 4. Conclusion

The **architecture** of the 4-stage Expand -> Hosting -> Lock Audit -> Contract rollout is **`VERIFIED`** in Emulator (`3/3`), **but operational execution tooling (`RT-OPS-1`: `firebase.json` + stale `deploy-preflight.mjs` + manual Stage C script gap `RT-MIG-1`) renders technical deployment readiness `B — CONDITIONALLY READY`**, requiring strict supervised operator step checks for Stage A -> Stage B -> Stage C -> Stage D.
