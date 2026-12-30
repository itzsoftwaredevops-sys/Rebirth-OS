# REBIRTH OS — Phase 3A Workstream C: Pilot Governance & Agreements Audit

**Audit Date (UTC):** `2026-12-12T13:05Z`  
**Overall Workstream Status:** **`PARTIALLY VERIFIED` — P0 Contractual Blocker**  
**Zero-Fabrication Notice:** `0` institutional agreements, `0` partner contracts, `0` safety pledges, and `0` cohort commitments currently exist.

---

## 1. Operational Procedures Coverage Audit (`PILOT_STANDARD_OPERATING_PROCEDURES.md`, `ADMINISTRATOR_RUNBOOK.md`, `DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md`)

| Governance Process | Documentation & Technical Evidence | Status | Identified Defect / Gap |
| :--- | :--- | :---: | :--- |
| Pilot participant onboarding & consent | SOP 1, `PILOT_ONBOARDING_FRAMEWORK`, `RegisterPage` (`acceptedTerms`), `VerifyEmailPage` | **`PARTIALLY VERIFIED`** | `/privacy` & `/terms` lack cross-border & DSAR clauses (`LEG-02`); `users/{uid}` doesn't store consent version/timestamp (`LEG-03`). |
| Organisational authority & ownership declaration | SOP 2, SOP 4, `createResource()` (`ownershipDeclared: true`, `consentAcceptedAt`), `/admin/organisations` | **`PARTIALLY VERIFIED`** | App enforces digital declaration, **but** zero signed institutional **Authority-to-Dispose / Pilot Participation Agreements** exist offline. |
| Asset registration, assessment & human review | SOP 4–5, `assessment.ts` (`rulesVersion: 1.0.0`, `humanReviewRequired` on hazards) | **`VERIFIED`** | Safety exclusion & human-review flagging work technically; SOPs require participant acknowledgement that rules assessment is **not** a safety inspection. |
| Custody transfer & recovery evidence | SOP 6–10, `passportService.ts`, `AdminImpactReviewPage` | **`VERIFIED`** | 3-tier verification & append-only custody chains enforced in `firestore.rules`. |
| Dispute handling, support & incident escalation | SOP 11–12, `AdminSupportDisputesPage`, `DATA_GOVERNANCE_AND_PRIVACY.md` §4, `INCIDENT_RESPONSE.md` | **`VERIFIED`** | Admin triage queues, `privateNotes` isolation, and 7-scenario incident playbook exist cleanly. |
| Data correction, deletion & withdrawal | `DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md`, `/app/settings` (`DELETION_REQUESTED`) | **`PARTIALLY VERIFIED`** | App locks access immediately (`isActiveUser()`); full withdrawal/data-handoff clauses inside institutional agreements & legal counsel review remain open. |
| Partner suspension & onboarding | SOP 3, `AdminPartnersPage` (7-state lifecycle + `Suspend`), `PARTNER_ONBOARDING_FRAMEWORK.md` | **`PARTIALLY VERIFIED`** | Software controls verified (`VERIFIED`), **but** Phase 1 doc `PARTNER_ONBOARDING_FRAMEWORK.md` L52–62 & `PILOT_CHARTER.md` §2 still describe old pre-Phase-2 4-state/sequential workflows (stale docs gap `GOV-02`). |

---

## 2. Pilot Agreements & Required Clauses Audit

Repository inspection across `docs/` confirms **zero draft or signed agreements** currently exist for any stakeholder category.

| Required Agreement / Instrument | Mandatory Legal & Operational Clauses Required Before Intake | Current Status |
| :--- | :--- | :---: |
| **1. Institutional Pilot Participation Agreement** *(Universities, SMEs, NGOs, Gov)* | Roles & responsibilities; 90-day pilot scope (`EEE` only); asset ownership & authority-to-dispose warranty; compulsory media sanitization notice; NDPA 2023 & Google Cloud cross-border consent; evidence collection/weighing access; liability allocation & disclaimer of guaranteed value/buyer availability; prohibited hazardous self-dismantling; dispute resolution; termination & data withdrawal terms. | **`NOT VERIFIED` (`GOV-01`, P0)** |
| **2. Recovery Partner Pilot Agreement & Safety Pledge** *(Repairers, Refurbishers, Recyclers)* | Activity-scoped permitted EEE categories; prohibition on hazardous processing without active NESREA + JISEPA permits; worker PPE, containment & honest weighing covenants; confidentiality & NIST SP 800-88 / data-wiping rules; non-representation of REBIRTH OS certification; immediate suspension/termination rights; indemnity & insurance disclosure. | **`NOT VERIFIED` (`GOV-01`, P0)** |
| **3. Data Processing Addendum (Institutional / Partner)** | Controller/processor split, security measures, sub-processor disclosure (Google Cloud/Firebase), 72h breach escalation cooperation, DSAR support SLA, prohibition on re-identifying `publicPassports`. | **`NOT VERIFIED` (`LEG-05`, P1)** |

---

## 3. Documentation Drift Observed (Stale Phase 1 Statements — Non-Blocking `P2`)

The following Phase 1 documents were written before `fc3b21c` / `2feb021` and need alignment in Phase 3B (`GOV-02`):
- [`PILOT_CHARTER.md`](../PILOT_CHARTER.md#L38-L46): references baseline `5468e6f`, `15/15` emulator tests (now `19/19`), sequential passport writes (now atomic `writeBatch`/`runTransaction`), 4 partner statuses (now 7 states), and missing support/impact admin UIs (now live in `2feb021`).
- [`PARTNER_ONBOARDING_FRAMEWORK.md`](../PARTNER_ONBOARDING_FRAMEWORK.md#L52-L62): marks `DRAFT`/`UNDER_REVIEW`/`EXPIRED` as planned Phase 2 DB enum (now live in `src/domain/lifecycle.ts` & `firebase/firestore.rules`).
- [`IMPACT_MEASUREMENT_FRAMEWORK.md`](../IMPACT_MEASUREMENT_FRAMEWORK.md#L50-L51): notes `impactRecords` lacks an admin review UI (now live on `/admin/impact`).
- [`DATA_GOVERNANCE_AND_PRIVACY.md`](../DATA_GOVERNANCE_AND_PRIVACY.md#L12-L14): cites `15/15` tests and claims signup consent is timestamped on registration (`users/{uid}` lacks consent timestamp/version field).
