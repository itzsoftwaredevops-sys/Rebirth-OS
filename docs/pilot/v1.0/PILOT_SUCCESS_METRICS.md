# REBIRTH OS — Pilot Operations v1.0: Success Metrics & Target Definitions

**Planning Horizon:** Initial 90-Day Controlled Pilot (Dutse / Jigawa State, Nigeria)  
**Baseline Reality Check (`2026-12-12`):** All real-world metrics below currently stand at **`0`**. Targets below represent **validation goals**, not achieved traction.

---

## 1. Core Pilot Planning Targets & Strict Counting Rules

| Indicator | Initial 90-Day Target | Current Actual | Mandatory Counting Definition | Does NOT Count |
| :--- | :---: | :---: | :--- | :--- |
| **Participating organisations** | **5** | **`0`** | Distinct Dutse/Jigawa SMEs, universities, NGOs, or institutions with an active workspace approved as `VERIFIED` in `/admin/organisations` AND >= 1 registered resource. | Test orgs (`[E2E TEST]`), unverified signups (`PENDING`), rejected orgs. |
| **Verified recovery partners** | **3** | **`0`** | Distinct `REPAIR_TECHNICIAN`, `REFURBISHER`, and `RECOVERY_PARTNER` records vetted via checklist, approved `VERIFIED` in `/admin/partners` with unexpired `verificationExpiresAt` (including >= 1 NESREA/state-permitted recycler for WEEE). | Self-submitted `PENDING` forms, `SUSPENDED` / `REJECTED` / `EXPIRED` partners. |
| **Assessed EEE assets** | **100** | **`0`** | Distinct physical assets (`resources`) having >= 1 saved, attributable deterministic assessment (`assessments/{id}`, `rulesVersion: 1.0.0`) with complete condition & hazard triage. | Drafts offline, duplicate assessments on same `resourceId`. |
| **Documented recovery outcomes** | **50** | **`0`** | Deduplicated (`resourceId`) `impactRecords` in `REUSED`, `REPAIRED`, `REFURBISHED`, or authorised `RECYCLED` with dated documentary `evidenceReference`, weighed mass (`measuredWeightGrams`), and verification tier tracked explicitly. | Simple asset registration, marketplace listing, or un-evidenced claims. |

---

## 2. Secondary Operational & Quality Validation Metrics

Track weekly in Pilot Coordinator reporting alongside the 4 headline targets:
1. **Evidence Completeness Rate:** % of `assessments` scoring `evidenceCompleteness >= 70%` (target `>= 80%` of assessed assets).
2. **Independent Verification Ratio:** % of logged `impactRecords` promoted from `RECORDED`/`ATTESTED` to `INDEPENDENTLY_VERIFIED` via admin evidence review (tracks credibility gap).
3. **Custody Integrity Verification:** % of completed passports passing `verifyCustodyEventChain()` (`100%` target).
4. **Hazardous Escalation Safety Compliance:** `100%` of `HAZARDOUS_DAMAGED` assets blocked from standard marketplace/non-hazardous partner routing (`0` safety policy breaches).
5. **System Reliability & Support Turnaround:** Spark quota utilization (`reads/writes` within free 50K/20K daily caps) and support ticket / dispute response SLA.
6. **Participant Usability & Willingness-to-Pay (WTP):** Structured Day-30 and Day-90 feedback scores from actual pilot custodians and partners (never fabricated or estimated beforehand).

---

## 3. Zero-Fabrication Reporting Covenant

- Every public/internal summary table must display three separate columns: **Self-Recorded**, **Partner Attested**, and **Independently Verified**.
- No uncalibrated CO2e avoidance figure may appear in Pilot v1.0 reports.
