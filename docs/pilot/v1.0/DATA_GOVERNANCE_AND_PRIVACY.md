# REBIRTH OS — Pilot Operations v1.0: Data Governance, Privacy & Incident Response

**Governing Context:** Firebase Spark Deployment (`rebirth-os`, Google Cloud infrastructure), Nigeria Pilot (Dutse / Jigawa State)  
**Legal Notice:** This operational framework incorporates baseline principles from the **Nigeria Data Protection Act (NDPA) 2023** for pilot risk management. **REBIRTH OS does not claim formal NDPA legal certification; qualified Nigerian legal counsel MUST review participant consent notices and cross-border transfer disclosures prior to onboarding institutional/individual pilot participants.**

---

## 1. Data Minimisation, Consent & Access Governance

| Control Area | Existing Verified Technical Control | Operational Pilot Rule |
| :--- | :--- | :--- |
| **Consent Capture** | Registration requires explicit checkbox consent (`acceptedTerms`) backed atomically by immutable `users/{uid}/policyAcceptances/{id}` records (`serverTimestamp()` + policy versions `CURRENT_TERMS_VERSION`/`CURRENT_PRIVACY_VERSION`); asset registration enforces `ownershipDeclared: true` and `consentAcceptedAt`. | Provide plain-language Pilot Information Sheet (external counsel approved) covering purpose, Firebase hosting/storage, and withdrawal rights before signup. |
| **Data Minimisation** | `users/{uid}` stores only account profile fields (`uid`, `displayName`, `email`, `countryCode`, `locale`, `platformRole`, `status`, policy acceptance metadata). No NIN, BVN, passport uploads, or payment cards are stored in Firestore. | Do **not** upload identity card scans or sensitive personal photos into free-text `uriOrRef` or `notes` fields; log only dated internal reference IDs. |
| **Tenant Isolation** | `firebase/firestore.rules` isolates `resources`, `assessments`, `passports`, `impactRecords`, `organisations`, `stakeholderInterviews` (admin-only), `supportTickets/*/privateNotes` (admin-only), and `auditLogs` strictly by `ownerUid` / active `organisationId` membership (verified in local Firestore Emulator suite `tests/security/firestore.rules.test.ts`). | Verified via Scenarios A–N in `tests/security/firestore.rules.test.ts`. |
| **Public vs Private Passports** | `publicPassports/{num}` exposes strictly non-PII fields (`allow list: if false`); raw `passports` denied publicly. Phase 3B adds structured City/State/Country inputs, Zod PII refinements, and read/write redaction (`src/domain/privacy.ts`). | All custody `location` fields MUST contain **City, State, Country** only—never home street addresses or GPS coordinates. |
| **Audit Trails** | `auditLogs` enforces append-only writes (`allow update, delete: if false`) scoped to actor/org/admin (`G.1`). | Admin reviews access `auditLogs` via `/admin/audit`. |

---

## 2. Retention, Correction, Suspension & Deletion Workflows (Spark Plan)

- **Evidence Retention:** Pilot operational logs (`passports`, custody `events`, `auditLogs`) are retained for the 90-day pilot duration plus documented post-pilot evaluation review unless legal/NDPA erasure applies.
- **Data Correction Requests:** Users update `displayName`, `countryCode`, and `locale` in `/app/settings`; resource metadata corrections prior to handover follow SOP #13 / admin escalation (`/contact` support ticket).
- **Account Suspension:** `PLATFORM_ADMIN` / `SUPER_ADMIN` sets `users/{uid}.status = 'SUSPENDED'` in `/admin/users`; `isActiveUser()` immediately blocks all protected reads/writes at Firestore Rules level.
- **Account Deletion Workflow (`DELETION_REQUESTED`):** Submitting account deletion in `/app/settings` logs the audit entry, sets `status = 'DELETION_REQUESTED'` (blocking all active reads/writes immediately in `firestore.rules`), and signs the user out. Because Firebase Spark has no automated Cloud Functions purge trigger, a **`SUPER_ADMIN` must complete manual Firebase Auth + non-audit PII erasure within 30 calendar days** per the operational [DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md](../../operations/DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md) (retaining anonymised/non-PII historical lifecycle counts where legally required and disclosed in privacy notices).

---

## 3. Nigeria Data Protection Act (NDPA) 2023 Readiness Flags

Issues flagged for **mandatory external Nigerian legal review** before live participant onboarding:
1. **Cross-Border Cloud Storage (NDPA Part VIII):** Cloud Firestore and Firebase Authentication store data on Google Cloud infrastructure outside Nigeria; Privacy Policy / Pilot Consent must obtain explicit informed consent or verify NDPC adequacy/contractual basis.
2. **Institutional vs Individual Controllers:** Clarify controller/processor responsibilities when a university or SME registers corporate asset custodians on REBIRTH OS.
3. **Immutable Append-Only Logs vs Erasure Rights (Right to Erasure vs Audit Integrity):** Legal counsel must validate excluding `actorUid` pseudonyms or scrubbing personal identifiers inside historical `auditLogs` / `events` versus statutory retention needs.
4. **Data Protection Officer / Breach Notification Timelines:** Verify NDPC 72-hour personal data breach notification workflow responsibility for Byzantine Nexus NG.

---

## 4. Specific Pilot Incident Response Procedures

All incidents must be logged, contained first, and escalated to the Pilot Coordinator & `SUPER_ADMIN` (extending `docs/operations/INCIDENT_RESPONSE.md`):

| Incident Category | Immediate Containment (< 1 Hour) | Investigation & Evidence Review | Remediation & Escalation |
| :--- | :--- | :--- | :--- |
| **1. Unauthorised Access** | Suspend compromised user in `/admin/users` (`SUSPENDED`); revoke Auth sessions via Firebase Console if admin. | Review `/admin/audit` for unauthorized reads/writes or role changes (`platformRole`, `members`). | Reset credentials, assess exposed tenant records, notify affected org & legal/NDPC if PII affected. |
| **2. Incorrect Asset Ownership** | Place affected resource/passport into `DISPUTED` / `SUSPENDED`; unpublish any linked listing via `/admin/marketplace`. | Inspect `resources.ownerUid`, ownership declaration timestamp, and institutional custodian proof offline. | Confirm rightful institutional owner; record corrective `DISPUTED` custody event; cancel unlawful listing. |
| **3. False Partner Credentials** | Immediately click **Suspend** on partner in `/admin/partners` (`SUSPENDED`) to block matching & `ATTESTED` authority. | Re-verify CAC registration, workshop address, and NESREA/state permit authenticity directly with issuer. | Keep `SUSPENDED`/`REJECTED`; audit all custody events previously attested by that org; alert affected asset owners. |
| **4. Fraudulent Custody Evidence** | Suspend actor (`SUSPENDED`) and submitting partner if complicit; freeze `passport` at current status (`DISPUTED`). | Cross-check referenced waybills, weighbridge slips, and timestamps against physical partner logs. | Do **not** edit append-only `events`; append a `DISPUTED` event, reject/revoke unverified `impactRecords`, notify org admin. |
| **5. Incorrect Recovery Claims** | Freeze public/pilot KPI reporting for affected batch; pause `impactRecords` aggregation sign-off. | Audit `impactRecords` against physical weighbridge receipts and partner intake confirmations. | Log corrected verified record or reclassify outcome; publish transparent erratum if already included in a draft summary. |
| **6. Personal Data Exposure** | If exposed on `/passport/:number` or `/marketplace`: suspend/remove listing immediately or escalate `publicPassports` cleanup via Console/admin. | Identify exact records, timestamps, and fields exposed; check whether code bug or user free-text entry caused leak. | Patch leak source, notify affected individuals promptly, evaluate 72-hour NDPC breach reporting duty. |
| **7. Disputed Recovery Outcomes** | Mark transaction `DISPUTED` in `/app/transactions`; suspend associated listing if public. | Pilot coordinator inspects buyer/seller notes (`/admin/transactions`), custody timeline, and physical receipt proof. | Facilitate documented bilateral resolution offline; record final resolution notes cleanly without unbacked outcome claims. |
