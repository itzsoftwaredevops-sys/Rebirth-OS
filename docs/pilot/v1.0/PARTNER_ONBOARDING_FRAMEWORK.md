# REBIRTH OS — Pilot Operations v1.0: Partner Onboarding & Verification Framework

**Applies To:** Controlled Pilot — Dutse, Jigawa State, Nigeria  
**Zero-Fabrication Notice:** `0` recovery partners are currently onboarded or verified for Pilot v1.0.

---

## 1. Pilot Participant Categories & Existing RBAC Mapping

| # | Participant Category | Primary Role (`src/domain/roles.ts`) | Platform Capabilities & Constraints |
| :-: | :--- | :--- | :--- |
| 1 | **Individuals & households** | `INDIVIDUAL_USER` | Register personal non-org resources, view assessments/passports, submit marketplace enquiries. |
| 2 | **SMEs & businesses** | `BUSINESS_OWNER` / `ORGANIZATION_ADMIN` | Create org workspace, invite staff, manage org EEE inventory, publish eligible listings, export org reports. |
| 3 | **Universities & educational institutions** | `ORGANIZATION_ADMIN` + `AUDITOR` | Multi-custodian asset registration, internal audit trail inspection (`AUDITOR` read-only in rules). |
| 4 | **Corporate organisations** | `ORGANIZATION_ADMIN` / `BUSINESS_OWNER` | Same multi-tenant org workspace isolation; requires manual admin org verification before pilot cohort labeling. |
| 5 | **Repair technicians** | `REPAIR_TECHNICIAN` | Non-hazardous diagnostic/component repair; may attest custody events (`ATTESTED`) for assigned org resources. |
| 6 | **Refurbishers** | `REFURBISHER` | Reconditioning, testing, wiping & resale preparation; may attest custody events for assigned org resources. |
| 7 | **Recycling organisations** | `RECOVERY_PARTNER` | Dismantling/material recovery; **mandatory** NESREA & state permit check if `handlesHazardous == true`. |
| 8 | **Independent auditors / authorised reviewers** | `AUDITOR` (Org) / `PLATFORM_ADMIN` / `SUPER_ADMIN` | Org `AUDITOR` inspects org data read-only; `PLATFORM_ADMIN` / `SUPER_ADMIN` performs platform-level `INDEPENDENTLY_VERIFIED` and partner reviews. |

> **Critical Governance Rule:** Completing a user signup, organisation creation, or partner application form **NEVER** makes an account or partner `VERIFIED`. Every partner begins as `PENDING` in Firestore (`partnerService.ts`) and can be promoted **only** by `PLATFORM_ADMIN` or `SUPER_ADMIN` (`firestore.rules` L418) after documentary & physical vetting.

---

## 2. Minimum Verification Evidence by Partner Type

### A. Repair Technician (`REPAIR_TECHNICIAN`)
- **Identity & Contact:** Government-issued ID of lead technician, verified email (`emailVerified`), active phone number checked via introductory call.
- **Skills & Experience:** Portfolio/reference check of computer/electronics repair competency (minimum 12 months verifiable bench experience or trade certification).
- **Service Location & Categories:** Confirmed physical workshop address in Dutse / Jigawa State and exact supported EEE categories (`computers-laptops`, `printers`, etc.).
- **Safety Pledge & Exclusion:** Written signed acknowledgment **not** to dismantle CRTs, mercury lamps, or swollen/leaking batteries (`handlesHazardous: false`).
- **Administrative Approval:** Approved via `/admin/partners` (`PLATFORM_ADMIN` / `SUPER_ADMIN`) with 1-year `verificationExpiresAt`.

### B. Refurbisher (`REFURBISHER`)
- **Organisation Identity:** CAC Business Name or Limited Company registration + authorised signatory ID.
- **Operational Address:** Inspected physical refurbishment premises in Dutse / regional hub with secure indoor storage.
- **Refurbishment Capabilities & Equipment:** Diagnostic benches, ESD/electrical testing tools, documented data-wiping SOP (e.g., NIST SP 800-88 clear/purge method for storage media).
- **Applicable Authorisations:** Local trade permits; if handling lithium-ion replacements or waste streams, documented downstream handover agreement with an authorised recycler.
- **Administrative Review:** Physical/video walkthrough logged before `VERIFIED` promotion.

### C. Recycling Organisation (`RECOVERY_PARTNER`)
- **Legal Organisation Identity:** CAC incorporation certificate and tax/corporate identification.
- **Facility & Operational Details:** Inspected sorting/storage facility details, weighbridge or calibrated industrial scale availability (`measuredWeightGrams`).
- **Applicable Environmental Authorisations:** Current, unexpired **NESREA** registration/accreditation and relevant State Ministry of Environment / environmental protection agency permits covering WEEE (and hazardous streams if `handlesHazardous: true`).
- **Processing Capability Evidence:** Inspection of sorting logs, storage containment, worker PPE practices, and downstream smelter/offtaker chain documentation.
- **Permit Verification by Authorised Reviewer:** Permit number entered in `permitReference`, original PDF/document verified offline, expiry date recorded, and `handlesHazardous` flag strictly gated by reviewer evidence.

---

## 3. Partner Lifecycle Statuses (Operational Model vs Existing Schema)

Because Pilot v1.0 preserves the deployed `v0.9.2` Firestore rules (`VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED'`), operational statuses map cleanly onto the live system today while flagging UI/schema expansion for Phase 2:

| Operational Status | Definition & Gate | Current v0.9.2 System Representation | Existing vs Proposed |
| :--- | :--- | :--- | :--- |
| **`DRAFT`** | Partner preparing dossier offline prior to portal submission. | Pre-submission (checklist/packet completed outside app before `/app/partners` form submit). | **Planned (Offline) / Proposed DB state (Phase 2)** |
| **`SUBMITTED`** | Organisation has submitted `/app/partners` application form (`PENDING`). | `partners/{id}.verificationStatus == 'PENDING'`. | **Existing Verified** |
| **`UNDER_REVIEW`** | Admin has opened offline vetting & permit verification against checklist. | Tracked via admin review log while record stays `PENDING` in Firestore until approved/rejected. | **Planned (SOP) / Proposed DB enum (Phase 2)** |
| **`VERIFIED`** | All evidence verified; 1-year `verificationExpiresAt` set; eligible for matching (`matching.ts`). | `verificationStatus == 'VERIFIED'` + future `verificationExpiresAt`. | **Existing Verified** |
| **`REJECTED`** | Failed vetting or missing required permits (`adminSetPartnerVerification(..., 'REJECTED')`). | `verificationStatus == 'REJECTED'` (excluded from matching & directory). | **Existing Verified** |
| **`SUSPENDED`** | Verified partner temporarily halted due to safety incident, dispute, or credential concern. | `verificationStatus == 'SUSPENDED'` via new `Suspend` button in `AdminPartnersPage` (P1 guardrail added in Phase 1). | **Existing Verified (New UI control in Phase 1)** |
| **`EXPIRED`** | 1-year `verificationExpiresAt` elapsed without renewal audit. | Dynamically excluded in both `scoreRecoveryPartner` (`matching.ts`) and `listVerifiedPartners` (`partnerService.ts`). | **Existing Verified (Runtime check added in Phase 1)** |

---

## 4. Verification Summary & Operator Actions

- **Existing Verified:** Admin verify/reject/suspend actions, 1-year expiry timestamping, runtime expiry exclusion in matching & directory queries, hazardous disqualification in `matching.ts`.
- **Operator Actions Required:** Perform offline vetting (CAC ID check, NESREA permit validation, site visit/video inspection, signed safety pledge) *before* clicking **Verify (1 yr)** in `/admin/partners`.
- **External Validation Required:** Confirm active NESREA / Jigawa State environmental permit validity directly with issuing bodies where available.
