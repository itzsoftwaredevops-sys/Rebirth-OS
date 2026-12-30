# REBIRTH OS — Phase 3B.5: Production Compatibility, Schema & Rollback Audit (Audit H)

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Live Baseline:** `2feb021b41c02c3e832112eb8378da95ab65c7e8` (`https://rebirth-os.web.app`, project `rebirth-os`, Firebase Spark)  
**Target State:** Local uncommitted Phase 3B changes over `138c5c5747fe3b35d01a30861aba945d3dd9d3a3`  
**Verdict:** **`PARTIALLY VERIFIED` / `NOT READY FOR ONE-STEP SEQUENTIAL DEPLOY`** — Introducing strict `resourcePassportLocks` Rules *before* Hosting (`2feb021` -> `Phase 3B`) breaks live passport issuance during deployment skew and breaks `2feb021` rollback.

---

## 1. Configuration, Infrastructure & Index Comparison (`2feb021` vs. Local Phase 3B)

- **`firebase.json`:** Zero changes (`hosting` -> `dist`, `firestore` -> `firebase/firestore.rules` + `firebase/firestore.indexes.json`). Security headers & CSP verified live on `https://rebirth-os.web.app` (HTTP `200`, `X-Frame-Options: DENY`, strict Google reCAPTCHA CSP).
- **`firebase/firestore.indexes.json`:** Zero changes (all `20` composite indexes match live `2feb021`). Newly added `adminGetCohortMetrics()` and `stakeholderInterviews` queries filter/sort on single fields (`verificationStatus`, `lifecycleStatus`, `verificationLevel`, `currentStatus`, `reviewStatus`, `status`, `interviewDate`) using Firestore automatic single-field indexes — **no new composite indexes required**.
- **`package.json` & `package-lock.json`:** Zero dependency changes (`npm audit --omit=dev` cleanly reports `0` vulnerabilities).
- **Spark & App Check Compatibility:** Preserves Firebase Spark `$0/month` free tier (no Functions, Cloud Run, Storage, or Blaze upgrade). Notice `adminGetCohortMetrics()` adds `17` parallel `getCountFromServer()` aggregation reads per `/admin` load; under Firebase Spark pricing, each `getCountFromServer()` counts 1 document read per up to 1,000 index entries, remaining low-cost for admin-only pilot loads. App Check enforcement remains **OFF**.

---

## 2. Asymmetric Deployment Compatibility Matrix (`H-1`)

| Transition / Skew Scenario | Compatibility Result | Exact Mechanism & Impact |
| :--- | :---: | :--- |
| **1. New Rules deployed FIRST + Old Hosting (`2feb021`) still live** | **BREAKS PASSPORT ISSUANCE** | Live `2feb021` `issuePassportForResource()` uses `writeBatch` and **does not** create `resourcePassportLocks/{resourceId}`. New Rules (`L312–313`) strictly require `existsAfter(resourcePassportLocks/$(resourceId))`, causing **100% of live passport issuances to fail (`PERMISSION_DENIED`)** until Hosting completes and caches clear. *(Signup `registerAccount` and `createResource` in `2feb021` remain compatible because `termsAcceptedAt` is optional on create and `2feb021` sends all required `resources` fields.)* |
| **2. New Hosting deployed FIRST + Old Rules (`2feb021`) still live** | **BREAKS SIGNUP, PASSPORTS & INTERVIEWS** | Old Rules lack `match /policyAcceptances`, lack `accounts` atomic `ACCOUNT_REGISTERED` `existsAfter()` rule on `auditLogs`, lack `match /resourcePassportLocks`, and lack `match /stakeholderInterviews`. Registration, passport issuance, and `/admin/interviews` fail immediately. |
| **3. New Rules + Existing Production Documents (`2feb021`)** | **MOSTLY COMPATIBLE (WITH LEGACY LOCK GAP)** | - **Legacy `users`:** Updatable cleanly (`L147` checks `!('termsAcceptedAt' in resource.data)` safely).<br>- **Legacy `impactRecords`:** Updatable cleanly (`L626` handles missing `reviewHistory`).<br>- **Legacy `partners`:** Compatible (`normalizePartnerStatus('PENDING')` handles old `'PENDING'` docs).<br>- **Legacy `passports`:** Readable & updatable, **but** existing pre-Phase-3B issued resources have NO `resourcePassportLocks/{resourceId}` document, so duplicate second-passport issuance stays possible on legacy resources until backfilled! |
| **4. Hosting Rollback to `2feb021` AFTER Rules Update** | **COUPLED ROLLBACK REQUIRED** | Rolling back Hosting alone (`firebase hosting:rollback`) without rolling back `firebase/firestore.rules` immediately **breaks** `issuePassportForResource()` (`2feb021` writes no lock doc). Conversely, rolling back Rules alone without rolling back Hosting **breaks** `registerAccount()`, `issuePassportForResource()`, and `/admin/interviews`. |

---

## 3. Recommended Safe Deployment Sequence (After Code Remediation)

To deploy safely **without** downtime or unrecoverable rollback asymmetry (once technical blockers `B-1`/`B-3`, `C-4`, `C-6`, `C-1`, `D-1`, `E-1` are fixed):

1. **Pre-Deployment Operator Audit:** Perform a read-only production count of existing `passports` docs (`rebirth-os`) to identify if any real/non-test passports need `resourcePassportLocks/{resourceId}` backfill (`0` user-facing records should remain un-locked).
2. **Option A — Two-Phase Expand/Contract Rules Rollout (Zero-Downtime Safe):**
   - **Stage 1 (Expand Rules):** Deploy backward-compatible Rules enabling `policyAcceptances`, `stakeholderInterviews`, `ACCOUNT_REGISTERED` batch audit logs, AND optional/tolerated `resourcePassportLocks` (while preventing duplicates if lock *or* deterministic index exists). Old Hosting (`2feb021`) stays 100% functional.
   - **Stage 2 (Deploy Hosting):** Deploy Hosting and smoke test `/auth/register`, `/app/resources/:id` passport issuance, and `/admin`.
   - **Stage 3 (Contract Rules + Lock Backfill):** Backfill any legacy locks (if non-zero production passports exist), then deploy strict mandatory `resourcePassportLocks` + required `termsAcceptedAt` Rules.
3. **Option B — Coupled Maintenance Window (If Production Has `0` Active Pilot Users):** Explicitly announce brief maintenance window (`2–5 min`), deploy `firestore:rules` then `hosting` sequentially (`firebase deploy --only firestore:rules --project rebirth-os` followed by `firebase deploy --only hosting --project rebirth-os`), verify `/auth/register` & passport issuance cleanly, and document paired rollback (`rules` + `hosting` together). **Keep App Check enforcement OFF.**
