# Market Assumptions Register

**Project:** REBIRTH OS (Byzantine Nexus NG)  
**Purpose:** Track every critical commercial, operational, regulatory, and technical assumption so hypotheses are explicitly tested before scaling or enabling paid tiers.

---

## Assumptions Table

| ID | Category | Assumption Statement | Risk Level | Validation Method | Status | Evidence / Notes |
| :--- | :--- | :--- | :---: | :--- | :---: | :--- |
| **ASM-01** | Problem | Nigerian SMEs, universities, and corporates hold significant retired EEE in storage due to lack of trusted, auditable disposal channels. | High | Phase 1 interviews (15 B2B/institutional) | `UNVALIDATED` | Secondary e-waste data confirms volume; institutional hoarding friction needs primary proof. |
| **ASM-02** | Problem | Urban individuals keep unused/broken electronics at home primarily because they lack trustworthy assessment, repair, and disposal options. | Medium | Phase 1 consumer interviews (10) + online survey | `UNVALIDATED` | Needs primary confirmation of top barrier (data privacy vs. price vs. convenience). |
| **ASM-03** | Value Prop | Asset owners value a Digital Rebirth Passport (QR-accessible lifecycle & custody trail) enough to register devices on REBIRTH OS. | High | Interview concept testing + Phase 9 pilot usage | `UNVALIDATED` | Must verify whether DRP is a "must-have" for B2B audits or merely "nice-to-have". |
| **ASM-04** | Supply / Partners | At least 1–2 NESREA-licensed recyclers in Lagos/Abuja will participate in a 90-day pilot and log digital custody attestations. | Critical | Direct outreach & discovery interviews | `UNVALIDATED` | Required before routing any hazardous/unrecoverable pilot assets. |
| **ASM-05** | Supply / Partners | Vetted Computer Village / Yaba repairers and refurbishers will adopt structured digital workflows to access institutional leads. | High | Repairer/refurbisher interviews (8) | `UNVALIDATED` | Must test digital literacy, mobile UX friction, and turnaround expectations. |
| **ASM-06** | Commercial / WTP | Businesses and institutions will pay for subscriptions, recovery verification, or impact reporting once pilot trust is established. | Critical | Van Westendorp WTP protocol in B2B interviews | `UNVALIDATED` | Blueprint prohibits activating paid features until pricing & terms are validated. |
| **ASM-07** | Commercial / WTP | Marketplace participants will accept a transparent transaction commission on completed circular electronics deals. | High | Partner & buyer WTP testing | `UNVALIDATED` | Risk of platform disintermediation (off-platform deals) must be assessed. |
| **ASM-08** | Operations | Deterministic, rules-based resource assessment provides sufficiently useful triage recommendations without paid external AI APIs. | Medium | Pilot accuracy review against technician diagnoses | `UNVALIDATED` | Blueprint requires deterministic baseline + human-review escalation for edge/hazardous cases. |
| **ASM-09** | Operations | Logistics (pickup/drop-off between asset owners and partners) can be coordinated via existing partner fleets or third-party couriers without REBIRTH OS owning vehicles. | High | Partner interviews & pilot operations | `UNVALIDATED` | Must determine who pays for pickup on low-value / end-of-life batches. |
| **ASM-10** | Regulatory | Operating strictly as a digital coordination platform (routing hazardous WEEE only to NESREA-licensed recyclers) does not require REBIRTH OS itself to hold a physical recycling facility permit. | Critical | Review of NESREA S.I. No. 79 of 2022 + Nigerian legal counsel | `PARTIAL (DESK REVIEW)` | Legal counsel confirmation required prior to commercial launch. |
| **ASM-11** | Technical | Firebase Spark free-tier quotas (Auth, Firestore reads/writes, Hosting) can support the initial 90-day pilot (100 assets, 5 orgs, 3 partners) using paginated queries and metadata-first design. | Medium | Emulator load checks & usage monitoring in Phases 3–8 | `UNVALIDATED` | Avoid Cloud Functions, paid storage, and unbounded listeners. |

---

## Review Cadence

Update this register at the conclusion of every batch of 10 primary interviews and at each phase gate. Move items from `UNVALIDATED` to `VALIDATED`, `PARTIALLY_VALIDATED`, or `INVALIDATED` with explicit links to evidence.
