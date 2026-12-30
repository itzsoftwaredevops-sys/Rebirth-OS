# REBIRTH OS — Institutional Data Processing Agreement (NDPA 2023 Draft)

> **DRAFT — NOT LEGALLY APPROVED — FOR EXTERNAL NIGERIAN LEGAL COUNSEL REVIEW ONLY**  
> Incorporates baseline Nigeria Data Protection Act (NDPA) 2023 structural elements for external counsel adaptation.

## 1. Parties & Roles
- **Controller / Institutional Participant:** `[INSTITUTION_LEGAL_NAME]`, `[INSTITUTION_ADDRESS]`.
- **Operator / Processor:** `[COMPANY_LEGAL_NAME_PENDING — Byzantine Nexus NG]`, operating REBIRTH OS (`https://rebirth-os.web.app`).
- *Counsel Determination Required:* Confirm Controller / Processor vs Joint-Controller allocation for shared marketplace and cross-organisation custody events under NDPA 2023.

## 2. Subject Matter, Duration & Categories of Data
- **Purpose:** Digital registration, condition assessment, QR passport traceability, partner handover coordination, and evidence-backed impact reporting for institutional EEE assets.
- **Data Subjects:** Institution administrators, staff custodians, auditors, and authorised partner contacts.
- **Data Categories:** Display names, work email addresses, organisation role assignments, UTC authentication/consent timestamps (`termsAcceptedAt`), and audit logs (`actorUid`). **No** government ID numbers (NIN/BVN), financial card data, or precise residential coordinates are intended to be stored.

## 3. Infrastructure & Cross-Border Transfer Disclosure (NDPA Part VIII)
REBIRTH OS is hosted on **Google Firebase (Spark Plan)** using Google Cloud Authentication and Cloud Firestore infrastructure located outside Nigeria (`[FIREBASE_REGION_CONFIRMED — e.g. eur3 / nam5 to be verified from project settings]`). Legal counsel must confirm the appropriate NDPA Part VIII transfer mechanism (adequacy, standard contractual safeguards, or explicit informed consent) prior to live onboarding.

## 4. Technical & Organisational Security Safeguards
- Firestore Security Rules tenant isolation (`organisationId` / `ownerUid`), role-scoped permissions, server-verified `policyAcceptances` timestamps, and Firebase App Check Fraud Defense integration.
- Private admin-only subcollection isolation for internal support triage notes (`supportTickets/{id}/privateNotes`) and anonymised research interviews (`stakeholderInterviews`).

## 5. Sub-Processors, Breach Notification & DSAR Assistance
- **Sub-Processors:** Google LLC (Firebase Hosting, Firebase Authentication, Cloud Firestore, reCAPTCHA Enterprise / Fraud Defense).
- **Personal Data Breach Notification:** Operator targets internal triage `< 24 hours` and NDPC / Controller statutory reporting alignment within **72 hours** where required under NDPA 2023 (`[BREACH_CONTACT_PENDING]`).
- **DSAR & Deletion (Spark Plan):** Account deletion requests trigger immediate Firestore Rules lock (`DELETION_REQUESTED`) and manual `SUPER_ADMIN` execution within 30 calendar days, subject to counsel determination on immutable `auditLogs` / chain-of-custody pseudonyms.

**Review Sign-Off Required by Nigerian Legal Counsel Prior to Execution:**  
Counsel Name / Chambers: `___________________________` Ref / Date: `___________`
