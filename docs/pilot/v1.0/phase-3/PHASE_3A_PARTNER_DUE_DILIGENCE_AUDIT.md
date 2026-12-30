# REBIRTH OS — Phase 3A Workstream B: Recovery-Partner Due Diligence Audit

**Audit Date (UTC):** `2026-12-12T13:05Z`  
**Overall Workstream Status:** **`NOT VERIFIED` — P0 Operational & Regulatory Blocker**  
**Pilot Geography:** Dutse, Jigawa State, Nigeria *(national permitted escalation for hazardous/recycler streams where no locally licensed facility exists)*  
**Current Verified Partner Count:** **`0`** *(confirmed on live deployment and in `PARTNER_ONBOARDING_FRAMEWORK.md`)*

---

## 1. Regulatory & Operational Context Researched

Authoritative e-waste regulatory requirements in Nigeria & Jigawa State require:
1. **Federal Regulator (NESREA):** *National Environmental (Electrical/Electronic Sector) Regulations* (2011, strengthened 2022) prohibit crude dismantling/burning of WEEE, toxic lead/mercury/flame-retardant releases, and unpermitted handling of CRTs/hazardous EEE. Formal recyclers/collection treatment centres require valid **NESREA** Waste/Toxic Substances and UEEE permits via the **NESPAM** portal using Best Available Technology (BAT) / Best Practicable Technology (BPT).
2. **Extended Producer Responsibility (EPR / EPRON):** Producers/importers are required to operate through approved **Producer Responsibility Organisations (PROs)** such as **EPRON**. Any REBIRTH OS pilot recycler claiming formal EPR alignment should document PRO relationship or NESREA WEEE accreditation.
3. **State-Level Oversight (Jigawa State — JISEPA):** Facilities located in Dutse / Jigawa State are subject to **Jigawa State Environmental Protection Agency (JISEPA)** sanitation, industrial waste containment, and local environmental clearances alongside **Jigawa State Urban and Regional Planning** siting alignment.

---

## 2. Assessment of Technical vs. Offline Due-Diligence Controls

| Partner / Participant Role | Technical Support Verified in `v0.9.3` | Offline Due-Diligence Gaps (`NOT VERIFIED`) |
| :--- | :--- | :--- |
| **Repair Technicians (`REPAIR_TECHNICIAN`)** | Role attestation (`ATTESTED` on custody), 7-state verification workflow, non-self-approval rule, hazardous disqualification (`handlesHazardous: false`). | Zero verified workshops in Dutse; no verified Gov ID, trade competency proof, or signed non-hazardous safety pledges collected. |
| **Refurbishers (`REFURBISHER`)** | Same 7-state & hazardous matching boundaries; asset assessment triggers media data-wipe reminders. | Zero verified refurbishment centres; no CAC verification, ESD/testing bench inspection, NIST SP 800-88 / documented data-wipe audit, or downstream e-waste handover contract verified. |
| **Recyclers (`RECOVERY_PARTNER`)** | `handlesHazardous` matching gate (`matching.ts` blocks non-hazardous partners & blocks `HAZARDOUS_DAMAGED` public marketplace listings in `firestore.rules`). | Zero NESREA NESPAM or JISEPA permits inspected/verified directly with issuing agencies; zero calibrated scale/weighbridge, PPE, containment, or downstream smelter checks performed. |
| **EEE Supplying Organisations** | Multi-tenant org workspaces, ownership declaration checkbox, consent flag. | Zero CAC/institutional authorisation checks, authority-to-dispose memos, or signed data-sanitization acknowledgments. |

> **Governance Reminder:** Approval inside `/admin/partners` (`VERIFIED`) records operator vetting status in REBIRTH OS only; it does **NOT** grant legal or regulatory authorisation to handle, transport, dismantle, or recycle EEE/WEEE.

---

## 3. Mandatory Offline Partner Due-Diligence Verification Checklist

An operator **MUST NOT** promote a partner to `VERIFIED` in `/admin/partners` until every stage below is logged with dated evidence:

| Verification Stage | Evidence Required (Repair / Refurb / Recycler Scope) | Required Sign-Off Distinction |
| :--- | :--- | :--- |
| **Stage 1 — Documents Received** | CAC Certificate / Business Registration (Refurb/Recycler), Lead Gov ID (Repair), Trade/Technical CVs, Written Data-Wipe SOP (Refurb), Signed Non-Hazardous Safety Pledge (if `handlesHazardous: false`), Copies of NESREA NESPAM & JISEPA Permits (Recycler), Public Liability / Facility Insurance certificate where held. | **Documents Received** *(not yet valid for approval)* |
| **Stage 2 — Documents Independently Verified** | CAC portal entity lookup matches legal name/directors; reference phone calls completed; **NESREA permit number & JISEPA clearance independently cross-checked** for active status and un-expired dates (never trust uploaded PDFs at face value). | **Documents Independently Verified** |
| **Stage 3 — Physical Premises Inspected** | In-person (or live timestamped GPS video) site visit in Dutse / facility location confirming: secure lockable storage, concrete floor / dry containment (no open soil dumping), fire extinguisher & PPE, working repair/ESD tools, and calibrated weighing scale (`kg` / `g` accuracy check). Confirm downstream contract for faulty parts/lithium batteries if Repair/Refurbisher. | **Physical Premises Inspected** |
| **Stage 4 — Regulatory Authorisation Confirmed** | Explicit boolean confirmation by Pilot Coordinator & Reviewer: valid federal NESREA + state JISEPA permits match intended WEEE scope (`handlesHazardous: true` **only** if explicitly covered by unexpired permits; otherwise locked to `false`). | **Regulatory Authorisation Confirmed** |
| **Stage 5 — Activity-Scoped App Approval** | Reviewer logs permit ID in `permitReference`, sets exact supported `capabilities`, verifies reviewer UID != `submittedByUid`, records audit rationale (`>= 5` chars), and transitions `UNDER_REVIEW → VERIFIED` (`1`-year expiry) in `/admin/partners`. | **Partner Approved for Specific Activity Only** |

**Workstream B Verdict:** **`NOT VERIFIED` (P0 Blocker).** Physical intake cannot start until `>= 1` Repair Technician, `>= 1` Refurbisher, and `>= 1` NESREA/state-permitted Recycler complete Stages 1–5 offline.
