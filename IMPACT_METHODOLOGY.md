# REBIRTH OS — Environmental Impact Methodology

**Version:** 1.0.0  
**Owner:** Byzantine Nexus NG  
**Primary SDG:** SDG 12 (Responsible Consumption and Production) · Supporting: SDGs 9, 11, 13

---

## 1. Core Integrity Principles

1. **No Registration-as-Diversion:** Registering or assessing a resource does **not** count as waste diverted. Only completed, documented recovery outcomes (`REUSED`, `REPAIRED`, `REFURBISHED`, `RECYCLED`) recorded in `impactRecords` contribute to recovery metrics.
2. **Strict Separation of Weight Tiers:**
   - `estimatedWeightGrams`: User/organisation estimate prior to weighing.
   - `measuredWeightGrams`: Physically weighed during intake or processing.
   - `verifiedWeightGrams`: Weight backed by `INDEPENDENTLY_VERIFIED` documentation.
   - Reports and UI charts must never merge estimated weight into verified mass totals.
3. **Double-Counting Prevention:**
   - Every `impactRecord` is keyed to a unique `resourceId` and `passportId`.
   - Aggregation deduplicates records by `resourceId`, retaining the single authoritative record with the highest verification level (`INDEPENDENTLY_VERIFIED` > `ATTESTED` > `RECORDED`, tie-broken by latest timestamp).
4. **Verification Transparency:**
   - Every impact record carries `verificationLevel` (`RECORDED`, `ATTESTED`, or `INDEPENDENTLY_VERIFIED`) and `methodologyVersion` (`"1.0.0"`).
   - Independently substantiated environmental benefits are reported separately from self-recorded or estimated outcomes.

---

## 2. Carbon & Conversion Factor Governance

- Version `1.0.0` of REBIRTH OS tracks **physical mass (grams/kilograms)**, **recovery outcome counts**, and **documented economic value (ISO currency minor units)** directly from evidence records without publishing uncalibrated CO2e savings numbers.
- Future CO2e avoidance estimates (`v1.1+`) may only be enabled after adopting peer-reviewed, country-appropriate EEE lifecycle conversion factors (e.g., DEFRA / EPA WARM / UNEP WEEE factors) with explicit citation and methodology version recorded on every document.

---

## 3. Exportable Reports

CSV exports include explicit columns for `methodologyVersion`, `verificationLevel`, `estimatedWeightGrams`, `measuredWeightGrams`, `verifiedWeightGrams`, `economicValueMinor`, and `currencyCode` so auditors can independently inspect every underlying record.
