# REBIRTH OS — Controlled Pilot Planning Targets & Metrics

**Project:** REBIRTH OS (Byzantine Nexus NG)  
**Evidence Policy:** All targets below are **planning targets only**. Current actual pilot metrics are **0**. No environmental savings or customer outcomes may be claimed without documented evidence in `impactRecords`.

---

## 1. 90-Day Pilot Planning Targets (Targets Only — Not Actual Traction)

| Pilot Metric | 90-Day Planning Target | Current Actual | Source of Record |
| :--- | :---: | :---: | :--- |
| Participating Organisations | **5** | `0` | `organisations` (`verificationStatus == 'VERIFIED'`) |
| Verified Recovery Partners | **3** | `0` | `partners` (`verificationStatus == 'VERIFIED'`, incl. >= 1 licensed recycler) |
| Assessed EEE Assets | **100** | `0` | `resources` + `assessments` (`rulesVersion: 1.0.0`) |
| Documented Recovery Outcomes | **50** | `0` | `impactRecords` (`REUSED`, `REPAIRED`, `REFURBISHED`, `RECYCLED`) |

---

## 2. Verification & Weight Reporting Rules

1. **Three-Tier Verification Tracking:**
   - `RECORDED` outcomes count separately from `ATTESTED` and `INDEPENDENTLY_VERIFIED` outcomes.
   - Public impact claims must prioritize `INDEPENDENTLY_VERIFIED` totals and disclose verification status transparently.
2. **Strict Weight Separation (No Mixing):**
   - `estimatedWeightGrams` (pre-weighing estimate)
   - `measuredWeightGrams` (weighed during intake/processing)
   - `verifiedWeightGrams` (backed by `INDEPENDENTLY_VERIFIED` documentation)
3. **Zero Uncalibrated Carbon Claims:**
   - Methodology `v1.0.0` tracks asset counts, recovery outcomes, physical mass (kg), and documented economic value (`NGN` minor units) without publishing unverified CO2e avoidance estimates.
4. **No Double Counting:**
   - Deduplicated strictly by `resourceId` (`src/domain/impact.ts`).
