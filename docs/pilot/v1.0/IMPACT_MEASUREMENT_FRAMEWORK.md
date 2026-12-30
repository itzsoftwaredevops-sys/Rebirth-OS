# REBIRTH OS — Pilot Operations v1.0: Impact Measurement Framework

**Methodology Version:** `IMPACT_METHODOLOGY_VERSION = '1.0.0'` (`src/domain/impact.ts`, `IMPACT_METHODOLOGY.md`)  
**Current Recorded Impact Metrics (`2026-12-12`):** **`0` outcomes, `0.00` kg recovered, `0` claimed CO2e savings**

---

## 1. Non-Inflation & Anti-Double-Counting Rules

1. **Registration ≠ Waste Diverted:** Creating a resource record (`resources`) measures inventory intent, not circular diversion.
2. **Marketplace Listing ≠ Completed Recovery:** Publishing a `PUBLISHED` listing or creating a transaction enquiry (`IN_NEGOTIATION`) does not count toward recovery totals.
3. **Strict `resourceId` Deduplication (`deduplicateImpactRecords`):** Each physical `resourceId` is counted **at most once** in impact totals. If multiple `impactRecords` reference the same `resourceId` across organisations or lifecycle stages, `aggregateImpactRecords()` retains only the record with the highest `VerificationLevel` (`INDEPENDENTLY_VERIFIED > ATTESTED > RECORDED`), breaking ties by latest `createdAt`.
4. **Strict Separation of Weight Tiers (Never Mixed):**
   - `estimatedWeightGrams` — owner intake approximation before weighing.
   - `measuredWeightGrams` — actual scale weight captured at partner intake/processing.
   - `verifiedWeightGrams` — measured weight corroborated by independently reviewed weighbridge/recovery evidence (`INDEPENDENTLY_VERIFIED` only).

---

## 2. Eight-Bucket Pilot Asset & Outcome Classification

| Operational Category | Qualification Criteria | Source Collection / Field | Counts as Recovery Outcome? |
| :--- | :--- | :--- | :---: |
| **1. Registered** | Valid `resources/{id}` with `ownershipDeclared: true` & consent timestamp. | `resources` (`lifecycleStatus == 'REGISTERED'`) | **No** |
| **2. Assessed** | Resource with saved attributable deterministic assessment (`rulesVersion: 1.0.0`). | `assessments` + `resources.lifecycleStatus == 'ASSESSED'` | **No** |
| **3. Reused** | Functional asset redistributed directly (`REUSED`) with handover evidence ref. | `impactRecords` (`outcomeType == 'REUSED'`) | **Yes (subject to tier)** |
| **4. Repaired** | Faulty EEE restored to working function (`REPAIRED`) by verified repair technician. | `impactRecords` (`outcomeType == 'REPAIRED'`) | **Yes (subject to tier)** |
| **5. Refurbished** | Tested, upgraded/wiped unit (`REFURBISHED`) ready for second-life deployment. | `impactRecords` (`outcomeType == 'REFURBISHED'`) | **Yes (subject to tier)** |
| **6. Recycled via Authorised Partner** | End-of-life/unrecoverable EEE dismantled/recovered (`RECYCLED`) exclusively by a `VERIFIED` `RECOVERY_PARTNER` with permit check. | `impactRecords` (`outcomeType == 'RECYCLED'`) | **Yes (requires valid partner)** |
| **7. Pending Verification** | Submitted recovery outcome at `RECORDED` (self-reported) or awaiting admin/evidence review. | `impactRecords` (`verificationLevel == 'RECORDED'`) | **Tracked separately (unverified)** |
| **8. Rejected / Unresolved** | Asset flagged `UNRECOVERABLE`, `DISPUTED`, `SUSPENDED`, or `CANCELLED` without documented diversion. | `resources` / `passports` (`UNRECOVERABLE`, `DISPUTED`, etc.) | **No (exception log)** |

---

## 3. Protocol for Any Future Environmental / Carbon Calculations

REBIRTH OS **does NOT claim avoided CO2e emissions** in Pilot v1.0. Before any future pilot cohort or investor report publishes carbon-avoidance estimates, all seven governance fields **must** be documented in a versioned methodology update:
1. Published calculation methodology standard (e.g., GHG Protocol Scope 3 / ITU-T L.1410 electronics lifecycle guidance).
2. Exact primary input data (device category, unit count, verified material fraction weights).
3. Explicit boundary and allocation assumptions (replacement rate, baseline grid mix vs repair lifetime extension).
4. Cited, versioned emission factors (external peer-reviewed or government source, never arbitrary multipliers).
5. Calculation date and methodology version stamp.
6. Confidence bounds and known methodological limitations.
7. Mandatory label separating **Estimated Benefit** from **Independently Substantiated Benefit**.

---

## 4. Implementation Status & Gap Flag

- **Existing Verified (`MET-01`, Phase 2 + Phase 3B Local):** `deduplicateImpactRecords()`, `aggregateImpactRecords()`, 3-tier counters, positive integer mass enforcement (`measuredWeightGrams` & `verifiedWeightGrams`), documentary evidence (`evidenceReference >= 3`) prerequisite for `APPROVED`, formula-injection-safe Net & Full Audit CSV exports (`tests/unit/impact.test.ts`), and `/admin/impact` admin review queue (`AdminImpactReviewPage`) with monotonic `reviewHistory` & self-approval block enforced in `firebase/firestore.rules`.
- **Remaining Operational / External Gate:** Pilot v1.0 still contains **`0` verified physical outcomes**; external weighbridge receipts remain offline evidence verified manually by `PLATFORM_ADMIN` / `SUPER_ADMIN` before approving claims.
