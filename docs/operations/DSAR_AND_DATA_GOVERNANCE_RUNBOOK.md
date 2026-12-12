# REBIRTH OS — DSAR, Data Governance & Account Erasure Operational Runbook

**Governing Context:** REBIRTH OS (`rebirth-os` · Firebase Spark Plan) — Dutse / Jigawa EEE Controlled Pilot  
**Control Classification:** **Documented Operational Controls Pending External Nigerian Legal Counsel Review** *(Not a legal compliance certification under NDPA 2023)*

---

## 1. Documented Controls vs External Legal Review Boundary

| Aspect | Documented Operational Control (Implemented) | Requires External Nigerian Legal Review (NDPA 2023) |
| :--- | :--- | :--- |
| **Account Blocking on Erasure Request** | `requestAccountDeletion()` sets `users/{uid}.status = 'DELETION_REQUESTED'`, logged to `auditLogs`, blocking all Firestore reads/writes immediately in `firebase/firestore.rules`. | Legal sign-off on exact retention periods and exemptions for immutable audit/custody chains (`NDPA Part VI`). |
| **Access / Export** | Authenticated workspace CSV exports (`/app/impact`, `/app/audit`) and `/admin/support` DSAR queue. | Confirmation that manual 30-day DSAR compilation format satisfies NDPC standards. |
| **Cross-Border Cloud Storage** | Disclosed operational reality: Cloud Firestore & Firebase Auth store records on Google Cloud servers outside Nigeria. | Written legal opinion on explicit user consent wording / standard contractual safeguards (`NDPA Part VIII`). |

---

## 2. Mandatory Pre-Disclosure Identity Verification Protocol

Before processing **any** DSAR (Access, Correction, or Deletion) submitted via `/contact` (`supportTickets`), email, or pilot coordinator channel, the operator **MUST verify identity** to prevent social-engineering data exposure:
1. Confirm the request originates from the **verified account email** (`Firebase Auth` `emailVerified == true`), OR match **two independent authenticators** (registered `uid` + active organisation ID + institutional authorisation memo).
2. For requests on behalf of an institution/university, confirm the requestor holds verified `ORGANIZATION_ADMIN` authority.
3. Log verification completion inside `/admin/support` (`internalNotes` — **admin-only**, never exposed publicly or to other users) before exporting or altering any record.

---

## 3. Operational Workflows (Firebase Spark Compatible — Zero Cloud Functions)

### A. Data Subject Access Request (DSAR — Target SLA: 14–30 Calendar Days)
1. **Intake:** Ticket logged via `/contact` (`supportTickets` with `topic: PRIVACY_DSAR`) or directly by Coordinator.
2. **Verify Identity:** Complete Section 2 check and set ticket `status: IN_REVIEW` with assigned admin UID in `/admin/support`.
3. **Compile Export Package:** Under verified admin session, export user-attributable data (`users/{uid}`, `organisations/*/members/{uid}`, personal `resources`, `passports`, `impactRecords`, user `auditLogs`) from Firestore Console/workspace CSVs (redacting any other tenant/org member PII).
4. **Deliver Securely & Record Proof:** Deliver encrypted/private archive to verified requestor, set `status: RESOLVED` with non-sensitive `resolutionSummary`, leaving `SUPPORT_TICKET_UPDATED` in `auditLogs`.

### B. Data Correction / Rectification Request (Target SLA: 7 Calendar Days)
1. Profile fields (`displayName`, `countryCode`, `locale`): guide user to update directly in `/app/settings`.
2. Non-custody resource fields (e.g., typo in `manufacturer`, `model`, `estimatedWeightGrams`): verify ownership dossier and assist correction or append clarifying assessment/note.
3. **Append-Only Custody / Audit Entries:** Never edit `events` or `auditLogs`; append a corrective follow-up custody event (`CUSTODY_TRANSFERRED` / `DISPUTED`) or corrective `impactRecords` decision referencing the original ID.

### C. Deletion & Account Closure (`DELETION_REQUESTED` → Manual Spark Purge within 30 Days)
1. **Immediate Technical Lock:** User triggers deletion in `/app/settings` (`DELETION_REQUESTED`) OR admin suspends (`SUSPENDED`) in `/admin/users`. `isActiveUser()` blocks all protected database reads/writes immediately.
2. **Weekly Admin Sweep:** `SUPER_ADMIN` checks `/admin/users` weekly for accounts in `DELETION_REQUESTED` status older than 48 hours (grace period for accidental clicks).
3. **Manual Spark Erasure Checklist (per confirmed UID):**
   - If the user created `publicPassports` where no multi-party custody recovery occurred, delete/privatise only where permitted by policy and org co-owners.
   - Delete or scrub personal profile fields (`displayName`, `email`) in Firestore `users/{uid}` and remove active non-audit personal drafts (`DRAFT` listings/partners) if sole owner without institutional transfer.
   - Delete user login credential in **Firebase Console → Authentication → Users → Delete account** (using verified UID).
   - **Never delete** statutory/multi-party immutable lifecycle `auditLogs` without legal sign-off; instead sever direct personal contact details (`users/{uid}`) and log `DSAR_ERASURE_COMPLETED` referencing the ticket ID.

### D. Data Retention & Disposal Schedule (Pilot Baseline — Pending Legal Confirmation)
- **Active Account & Org Records:** Retained while pilot participation is active.
- **Public Marketplace Drafts / Cancelled Test Artifacts:** Reviewed quarterly for stale draft cleanup.
- **Support Tickets & Disputes:** Closed tickets retained for 12 months post-pilot for accountability, then purged of contact PII unless legally disputed.
- **Custody Events & Audit Logs:** Retained per institutional traceability obligation; reviewed after 90-day pilot evaluation.

### E. Privacy Incident & 72-Hour NDPC Evaluation Trigger
- Any suspected unintended personal data exposure (e.g., PII entered into public `publicPassports.location` or wrong-tenant read) triggers immediate containment in `< 1 hour` per [DATA_GOVERNANCE_AND_PRIVACY.md](../pilot/v1.0/DATA_GOVERNANCE_AND_PRIVACY.md) and founder/legal counsel evaluation against **NDPA Section 40 (72-hour notification to Nigeria Data Protection Commission)** rules.

---

## 4. Roles, Responsibilities & Completion Evidence
- **Data Protection Contact / Coordinator:** Triage DSAR tickets (`/admin/support`), run identity checks, coordinate with legal counsel.
- **`SUPER_ADMIN`:** Execute privileged Console Auth deletion and Firestore PII erasure steps.
- **Completion Evidence Required:** Support ticket ID (`/admin/support` set to `RESOLVED`), `SUPPORT_TICKET_UPDATED` audit log timestamp, and checklist confirmation signed off offline by `SUPER_ADMIN` (zero raw PII copied into `auditLogs`).
