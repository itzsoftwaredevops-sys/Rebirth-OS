# REBIRTH OS — Pilot Operations v1.0: EEE Asset Assessment & Safety Standard

**Engine Reference:** `src/domain/assessment.ts` (`ASSESSMENT_RULES_VERSION = '1.0.0'`)  
**Critical Disclaimer:** REBIRTH OS automated assessment is an **explainable decision-support triage aid only**. It is **NEVER** a substitute for an on-site electrical, fire, chemical, or occupational safety inspection.

---

## 1. Mandatory Assessment Input Dimensions

Every asset evaluated in `/app/assessments` must capture structured inputs alongside registered resource attributes (`src/domain/types.ts`, `src/domain/assessment.ts`):
1. **Asset Category:** `computers-laptops`, `monitors`, `printers`, `mobile-devices`, `networking`, `office-electronics`, or `other-eee`.
2. **Manufacturer & Model:** Captured where legible on chassis/nameplate (missing details reduce evidence completeness).
3. **Approximate Age (Years):** Numeric `0–50` where known (`-15` completeness points if unknown).
4. **Physical & Functional Condition:** Self-reported/inspected tier (`WORKING`, `MINOR_FAULT`, `MAJOR_FAULT`, `NON_FUNCTIONAL`, `PARTS_ONLY`, `HAZARDOUS_DAMAGED`).
5. **Diagnostic Triage Inputs (`AssessmentInput`):**
   - `powersOn`: Tested power-on behaviour (`true`, `false`, or `null` unknown).
   - `isComplete`: Hardware completeness (missing drives/chargers/cables/panels).
   - `damageDescription`: Fault summary (`>= 20` characters required for full completeness points).
   - `availableParts` & `repairHistory`: Prior servicing notes.
   - `evidenceCount`: Photo/document metadata references attached.
6. **Hazardous Indicator Screen (`HazardousIndicators`):** Explicit boolean screening before any outcome is calculated.

---

## 2. Deterministic Triage Outcomes & Explainability (`v1.0.0`)

| Recommendation Output | Deterministic Rule Criteria | Human Review Flag | Permitted Next Pathway |
| :--- | :--- | :---: | :--- |
| **`REUSE_CANDIDATE`** | `WORKING`, powers on (`!== false`), complete (`!== false`), age `<= 8 yrs` (or unknown). | Optional (`true` if completeness `< 50%`) | Direct reuse, donation, or verified marketplace resale after data wipe. |
| **`REPAIR_CANDIDATE`** | `MINOR_FAULT`, or `NON_FUNCTIONAL` where power/age suggests technician viability. | `true` if `NON_FUNCTIONAL` bench triage needed or completeness `< 50%` | Route to verified `REPAIR_TECHNICIAN`. |
| **`REFURBISHMENT_CANDIDATE`** | `WORKING` age `> 8 yrs`, `MAJOR_FAULT` age `< 7 yrs`, or `PARTS_ONLY` harvesting. | `true` if `MAJOR_FAULT < 7 yrs` | Route to verified `REFURBISHER`. |
| **`RECYCLING_CANDIDATE`** | `MAJOR_FAULT` age `>= 7 yrs`, or `NON_FUNCTIONAL` failing power-on (`age >= 5` or unknown). | `true` if completeness `< 50%` | Route to verified `RECOVERY_PARTNER` / licensed recycler. |
| **`SPECIALIST_REVIEW_REQUIRED`** | **Any** hazardous flag (`HAZARDOUS_DAMAGED`, swollen/leaking battery, cracked CRT, burnt PCB/odor, mercury lamp). | **`true` (ALWAYS MANDATORY)** | **HOLD from standard flows**; escalate to licensed hazardous specialist or exclude. |

### Transparent Evidence & Confidence Output
Every saved `assessments/{id}` document preserves:
- `assessmentMethod: 'DETERMINISTIC_RULES'` and `rulesVersion: '1.0.0'`.
- `evidenceCompleteness` (`20–100` additive breakdown) and explicit `missingInformation[]` items.
- `confidenceScore` (`30–98` weighted `65%` rule certainty + `35%` completeness; minimum `75` on hazardous hold).
- `reasoning[]` sentences and `safetyWarnings[]` (including mandatory **Data Sanitization Reminder** for laptops, mobile devices, networking, and printers).

---

## 3. Mandatory Safety Prohibitions & Asset Exclusion Rules

1. **AI/Rules Cannot Approve Hazardous Handling:** No automated rule, browser classifier, or user checkbox may override `SPECIALIST_REVIEW_REQUIRED` (`humanReviewRequired: true`) when hazardous indicators exist.
2. **Marketplace Isolation:** `HAZARDOUS_DAMAGED` equipment cannot be listed on the public Circular Marketplace (`marketplaceListingSchema` and `createMarketplaceListing` enforce rejection).
3. **No Dismantling or Hazardous Handling Instructions:** Coordinators, assessment text, and field guides must **NEVER** instruct users or uncertified technicians on how to pry out swollen batteries, discharge CRT anodes, open sealed mercury tubes, or neutralize chemical leaks.
4. **Physical Exclusion Protocol:** Any device exhibiting active heat, smoke, chemical odor, shattered CRT vacuum glass, or ruptured battery cells must be excluded immediately from pilot handling and left undisturbed in a ventilated, non-combustible area under the owning organisation's local safety protocol until an appropriately licensed hazardous-waste handler advises.

---

## 4. Verification Status

- **Existing Verified:** Deterministic triage rules, confidence/completeness calculation, storage-wipe safety warning, hazardous escalation, unit tests (`tests/unit/assessment.test.ts` `5/5`), and `HAZARDOUS_DAMAGED` marketplace block.
- **Proposed Enhancement (Phase 2):** Allow uploading/linking multiple verified inspection photos if Spark storage or approved external evidence hosting is introduced.
