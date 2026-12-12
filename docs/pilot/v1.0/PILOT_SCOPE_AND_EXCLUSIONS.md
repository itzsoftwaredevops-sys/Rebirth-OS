# REBIRTH OS — Pilot Operations v1.0: Pilot Scope and Exclusions

**Applies To:** Controlled Pilot — Dutse, Jigawa State, Nigeria (EEE Vertical)  
**Documentation Status:** **Governance Specification (Zero Field Operations Executed Yet)**

---

## 1. Operational Boundary Principle

During Pilot v1.0, REBIRTH OS operates exclusively as a **digital circular-resource intelligence, traceability, and partner-coordination system**. Physical handling, logistics, diagnosis, repair, refurbishment, dismantling, storage, and material recovery remain the sole legal and operational responsibility of asset owners and independently authorised third-party technicians or licensed recyclers.

---

## 2. Strictly IN SCOPE (Pilot v1.0)

1. **EEE Asset Identification & Inventory Preparation:** Cataloguing retired or underutilized computers, laptops, monitors, printers, mobile phones/tablets, networking gear, and office electronics.
2. **Digital Asset Registration:** Capturing metadata, declared ownership, estimated weights, city/region location, non-sensitive evidence references, and consent timestamps (`/app/resources/new`).
3. **Deterministic Condition Assessment:** Explainable, rules-based triage (`rulesVersion: 1.0.0`) generating indicative recovery recommendations and missing-data alerts (`/app/assessments`).
4. **Candidate Pathway Identification:** Flagging units as candidates for reuse, repair, refurbishment, or licensed recycling—and escalating suspected hazards for specialist human review.
5. **Digital Rebirth Passport (DRP) & Public QR Verification:** Issuing `REB-NG-YYYY-XXXXXX` identifiers with public, PII-redacted QR lookups (`/passport/:passportNumber`).
6. **Partner Onboarding & Verification Records:** Reviewing identity, capability, region, and environmental authorisation documentation before listing verified partners (`/admin/partners`).
7. **Chain-of-Custody Documentation:** Recording handover and processing events with explicit `RECORDED`, `ATTESTED`, and `INDEPENDENTLY_VERIFIED` separation.
8. **Evidence-Backed Recovery Outcome Logging & Analytics:** Recording weighed outcomes, documented recovery pathways, CSV exports, and progress against planning targets.
9. **Marketplace Coordination (Non-Payment Pilot Mode):** Publishing verified non-hazardous circular listings and tracking buyer enquiries/negotiations without collecting card/bank credentials.

---

## 3. Strictly OUT OF SCOPE (Prohibited in Pilot v1.0)

| Excluded Activity | Operational & Safety Rationale |
| :--- | :--- |
| **Hazardous Waste Processing** | REBIRTH OS operates no dismantling plants, smelters, chemical recovery, or hazardous containment facilities. |
| **Unauthorised Physical Collection, Transport, or Dismantling** | Platform staff/coordinators must not collect, transport, store, or open hazardous electronics; physical custody passes only between declared owners and vetted/authorised partners. |
| **Hazardous Material Handling Instructions** | Neither the platform UI nor pilot SOPs may instruct laypersons or uncertified users on opening cracked CRTs, venting/removing swollen lithium-ion cells, or breaking mercury lamps. |
| **Claims of Regulatory Certification** | REBIRTH OS outputs (`ATTESTED`, `INDEPENDENTLY_VERIFIED`, DRP) certify platform documentation status only—never statutory NESREA/government compliance certificates. |
| **Large-Scale Industrial Recycling** | Pilot volume is scoped to an institutional/SME validation cohort (`100` assessed assets target), not municipal or industrial tonnage contracts. |
| **Automated Environmental Certification or Carbon-Credit Issuance** | Deterministic triage and weight sums do not calculate, sell, or attest verified carbon offsets/credits. |
| **Crypto / Token Incentives & Online Payment Processing** | Explicitly excluded on Spark Pilot Mode (`no card storage`, `no payment gateway`). |
| **International Cross-Border Shipment / Expansion** | All Pilot v1.0 transactions and physical movements remain domestic within Nigeria (focused on Dutse/Jigawa, with national licensed recycler routing only when permitted transport is arranged). |

---

## 4. Mandatory Asset Exclusion Criteria (Hold / Escalate Outside Ordinary Pilot Flow)

An asset **MUST BE EXCLUDED** from ordinary marketplace listing, standard repair shop dispatch, and layperson courier transport if any of the following applies:
- Swollen, punctured, leaking, overheated, or corroded lithium-ion / lead-acid batteries (`thermal runaway` / fire hazard).
- Cracked or shattered CRT glass tubes (leaded glass & phosphor powder hazard).
- Evidence of leaking capacitors, PCB oil, burnt chemical odor, asbestos insulation, or unknown liquid/powder contamination.
- Broken fluorescent/CCFL display backlights containing mercury vapor.
- Unclear legal ownership, active institutional asset-disposal embargo, or unwiped confidential institutional storage media pending data destruction.
- Unidentified radioactive, medical, or industrial equipment outside commercial/office EEE.

**Required Action Upon Trigger:** Leave status in `SPECIALIST_REVIEW_REQUIRED` / `SUSPENDED`, isolate physically in place per institutional HSE officer guidance, and route **only** to an actively verified `RECOVERY_PARTNER` holding `handlesHazardous: true` and verified unexpired NESREA/state environmental permits—or exclude from pilot intake entirely.

---

## 5. Implementation Status Matrix

- **Existing Verified:** Marketplace blocks `HAZARDOUS_DAMAGED` both in UI dropdown (`MarketplacePage.tsx`), validation schema (`marketplaceListingSchema`), and service (`createMarketplaceListing`); `assessment.ts` forces `SPECIALIST_REVIEW_REQUIRED` + `humanReviewRequired: true`; `matching.ts` disqualifies non-hazardous partners.
- **Operator Actions Required:** Ensure field onboarding briefs instruct institutional/SME participants never to force `HAZARDOUS_DAMAGED` assets into standard repair flows or marketplace drafts.
- **External Validation Required:** HSE / NESREA waste-handler verification for any Dutse or regional recycler handling excluded/hazardous WEEE.
