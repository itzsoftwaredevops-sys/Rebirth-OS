# REBIRTH OS — Pilot Operations v1.0: Standard Operating Procedures (SOPs 1–13)

**Applies To:** Dutse / Jigawa EEE Controlled Pilot  
**Authorization Rule:** All SOPs strictly use existing RBAC roles (`SUPER_ADMIN`, `PLATFORM_ADMIN`, `ORGANIZATION_ADMIN`, `BUSINESS_OWNER`, `RECOVERY_PARTNER`, `REPAIR_TECHNICIAN`, `REFURBISHER`, `INDIVIDUAL_USER`, `BUYER`, `AUDITOR`).

---

## SOP 1: Participant Registration
- **Responsible Role:** Participant (`INDIVIDUAL_USER` / Org Representative) + Pilot Coordinator (support)
- **Required Inputs:** Full display name, valid email, 8+ char password, country (`NG`), Terms & Privacy acceptance.
- **Required Evidence:** Email verification click (`emailVerified: true` in Firebase Auth).
- **Steps:** (1) Review Pilot Information Notice offline; (2) Register at `/auth/register` checking `acceptedTerms`; (3) Verify email via link in inbox (`/auth/verify-email`); (4) Confirm active workspace load at `/app`.
- **Expected Result:** `users/{uid}` created with `platformRole: 'USER'`, `status: 'ACTIVE'`.
- **Failure Conditions:** Unverified email blocks org invitation acceptance (`invitations` rule); weak password rejected by Zod.
- **Escalation Path:** Contact Pilot Coordinator / submit `/contact` support ticket if verification email expires.
- **Audit Requirements:** Automated Firebase Auth timestamp + `users/{uid}.createdAt`.

## SOP 2: Organisation Onboarding
- **Responsible Role:** `ORGANIZATION_ADMIN` / `BUSINESS_OWNER`, reviewed by `PLATFORM_ADMIN` / `SUPER_ADMIN`
- **Required Inputs:** Organisation display name, legal entity name, `organisationType`, `countryCode: NG`, `currencyCode: NGN`, verified business address.
- **Required Evidence:** Signed Pilot Participation Agreement, CAC/institutional registration check, signatory ID check.
- **Steps:** (1) Org lead creates workspace at `/app/organisation`; (2) Invites internal staff at `/app/users` (`AUDITOR`, `ORGANIZATION_ADMIN`, etc.); (3) Coordinator completes offline `PILOT_ONBOARDING_CHECKLIST.md`; (4) `PLATFORM_ADMIN` approves in `/admin/organisations` (`VERIFIED`).
- **Expected Result:** Tenant-isolated `organisations/{orgId}` marked `VERIFIED`; creator holds `ORGANIZATION_ADMIN`.
- **Failure Conditions:** Duplicate workspace creation, unverified legal identity, personal Gmail lacking institutional confirmation.
- **Escalation Path:** Hold at `PENDING`; escalate questionable institutional claims to `SUPER_ADMIN`.
- **Audit Requirements:** `ORGANISATION_CREATED`, `MEMBER_INVITED`, `ORGANISATION_VERIFICATION_UPDATED` in `auditLogs`.

## SOP 3: Partner Verification
- **Responsible Role:** Partner `ORGANIZATION_ADMIN` (submit) + `PLATFORM_ADMIN` / `SUPER_ADMIN` (vet & approve)
- **Required Inputs:** Partner type (`REPAIR_TECHNICIAN`, `REFURBISHER`, `RECOVERY_PARTNER`), capabilities, regions (`Jigawa`), `handlesHazardous`, `permitReference`.
- **Required Evidence:** Government ID, physical premises check, skill/equipment check, signed non-hazardous safety pledge—or unexpired NESREA + state environmental permits if `handlesHazardous: true`.
- **Steps:** (1) Complete SOP 2 org workspace; (2) Submit partner profile at `/app/partners`; (3) Admin completes offline credential/permit vetting (`PARTNER_ONBOARDING_FRAMEWORK.md`); (4) Click **Verify (1 yr)** or **Reject** in `/admin/partners` (or **Suspend** if non-compliant later).
- **Expected Result:** Partner marked `VERIFIED` with 1-year `verificationExpiresAt` (`null` -> rejected/suspended excluded automatically).
- **Failure Conditions:** Missing/expired NESREA permit with `handlesHazardous: true`; unverified workshop address.
- **Escalation Path:** Reject with reason offline; escalate suspected forged permits per Incident Response (`DATA_GOVERNANCE_AND_PRIVACY.md`).
- **Audit Requirements:** `PARTNER_APPLICATION_SUBMITTED`, `PARTNER_VERIFICATION_UPDATED` in `auditLogs`.

## SOP 4: Asset Registration
- **Responsible Role:** Asset Owner (`INDIVIDUAL_USER`, `ORGANIZATION_ADMIN`, or `BUSINESS_OWNER`)
- **Required Inputs:** Title, 10+ char description, EEE category, condition, quantity, country/region/city (`Dutse, Jigawa`), ownership declaration, submission consent, optional weight/serial ref.
- **Required Evidence:** Clear asset identifier/tag and owner storage-wipe attestation where data-bearing.
- **Steps:** (1) Confirm active org context in `/app` switcher; (2) Open `/app/resources/new`; (3) Inspect physical casing/battery externally without opening sealed devices; (4) Record `HAZARDOUS_DAMAGED` if swollen battery, cracked CRT, or burn odor is observed; (5) Submit form.
- **Expected Result:** `resources/{id}` saved in `REGISTERED` state inside tenant scope (`PRIVATE_ORG`).
- **Failure Conditions:** Missing ownership/consent check; uploading confidential PII inside free-text fields.
- **Escalation Path:** Halt physical movement and contact institutional HSE officer + Pilot Coordinator if active hazard observed.
- **Audit Requirements:** `RESOURCE_REGISTERED` in `auditLogs`.

## SOP 5: Asset Assessment
- **Responsible Role:** Asset Owner or Authorised Technical Assessor (`REPAIR_TECHNICIAN` / `REFURBISHER` / `ORGANIZATION_ADMIN`)
- **Required Inputs:** Registered resource + power-on check (only if externally safe), completeness check, damage description, prior repairs, hazardous indicator booleans.
- **Required Evidence:** Inspection notes and evidence reference count (`>= 1` target).
- **Steps:** (1) Open `/app/assessments`; (2) Select resource; (3) Answer `HazardousIndicators` honestly first; (4) Run deterministic evaluation (`rulesVersion: 1.0.0`); (5) Review safety warnings, missing information, and `humanReviewRequired` flag.
- **Expected Result:** `assessments/{id}` persisted; resource transitions `REGISTERED → ASSESSED`.
- **Failure Conditions:** Any hazardous flag triggers `SPECIALIST_REVIEW_REQUIRED` + `humanReviewRequired: true`; must NOT override.
- **Escalation Path:** Quarantine flagged unit in place; coordinate only with verified `handlesHazardous: true` `RECOVERY_PARTNER`.
- **Audit Requirements:** `RESOURCE_ASSESSED` and `RESOURCE_STATUS_TRANSITIONED` in `auditLogs`.

## SOP 6: Digital Rebirth Passport Issuance
- **Responsible Role:** Asset Owner / `ORGANIZATION_ADMIN`
- **Required Inputs:** Existing registered/assessed resource (`resources/{id}`).
- **Required Evidence:** Verified asset identity and city/region location string (no residential address).
- **Steps:** (1) Open `/app/resources/:resourceId`; (2) Click **Issue Digital Rebirth Passport**; (3) Verify generated `REB-NG-YYYY-XXXXXX` number and QR code render on `/app/passports/:passportId`; (4) Optionally print QR tag for asset chassis; (5) Test `/passport/:passportNumber` confirms zero PII exposure.
- **Expected Result:** Private `passports/{id}`, genesis `events/{id}`, and PII-redacted `publicPassports/{num}` created (`RECORDED`).
- **Failure Conditions:** Partial write error on poor connection (verify passport + public projection both exist).
- **Escalation Path:** Report missing `publicPassports` doc to admin for reconciliation (`/contact`).
- **Audit Requirements:** `PASSPORT_ISSUED` in `auditLogs` + SHA-256 genesis event.

## SOP 7: Recovery Pathway Assignment
- **Responsible Role:** Asset Owner / `ORGANIZATION_ADMIN` + Partner Lead
- **Required Inputs:** Assessed resource (`categoryId`, `condition`, `region: Jigawa`, recommendation).
- **Required Evidence:** Matched partner eligibility from `/app/partners` (`rankRecoveryPartners`).
- **Steps:** (1) Review eligible partners on `/app/partners` (confirm active `VERIFIED` status & matching hazardous flag); (2) For eligible non-hazardous assets, optionally publish `/app/marketplace` listing (`createMarketplaceListing` blocks `HAZARDOUS_DAMAGED`); (3) Agree custody schedule offline.
- **Expected Result:** Qualified verified partner selected (`MATCHED`); unqualified/unverified/expired partners excluded.
- **Failure Conditions:** No local `RECOVERY_PARTNER` in Dutse for hazardous items → hold asset until regional permitted logistics are verified.
- **Escalation Path:** Pilot Coordinator coordinates verified regional NESREA-licensed partner referral.
- **Audit Requirements:** `LISTING_PUBLISHED` (if listed) / matching transaction enquiry (`TRANSACTION_ENQUIRY_CREATED`).

## SOP 8: Custody Event Recording
- **Responsible Role:** Sending Custodian or Verified Receiving Partner (`REPAIR_TECHNICIAN`, `REFURBISHER`, `RECOVERY_PARTNER`)
- **Required Inputs:** `eventType`, `newCustodianId`, `location` (`City, State, NG`), `evidenceReference`, `notes`.
- **Required Evidence:** Dated handover receipt ID, intake tag ID, or weighbridge slip ID.
- **Steps:** (1) Open `/app/passports/:passportId`; (2) Record handover (`COLLECTED`, `CUSTODY_TRANSFERRED`, `IN_PROCESSING`, or `RECOVERED`)—partners write `ATTESTED` if member of active partner org, owners write `RECORDED`; (3) Click **Verify Hash Chain Integrity** to confirm `GENESIS` continuity.
- **Expected Result:** Append-only custody event hashed (`SHA-256`) and public non-PII timeline updated.
- **Failure Conditions:** Permission denied if non-partner attempts `ATTESTED`; residential address leaked in `location`.
- **Escalation Path:** Log corrective `DISPUTED` event + contact `PLATFORM_ADMIN` (never attempt event edit/delete).
- **Audit Requirements:** `CUSTODY_EVENT_RECORDED` in `auditLogs` + chained event hash.

## SOP 9: Evidence Submission
- **Responsible Role:** Asset Owner or Partner Custodian
- **Required Inputs:** Non-sensitive `referenceType` (`PHOTO_METADATA`, `DOCUMENT_REF`, `EXTERNAL_LINK`), `label`, dated `uriOrRef` (within `.max(500)`).
- **Required Evidence:** Waybill ref, bench repair sheet ID, data-wipe completion log ID, or weighbridge ticket number (zero raw PII/ID card photos).
- **Steps:** (1) Store physical/institutional dossier PDFs/photos securely offline in designated org folder; (2) Enter exact traceable document ID / metadata reference into resource, custody event, or impact submission; (3) Share physical/admin dossier copy privately with reviewer when requested for `INDEPENDENTLY_VERIFIED` check.
- **Expected Result:** Every claimed event or outcome maps 1:1 to a verifiable offline artefact ID.
- **Failure Conditions:** Missing evidence reference on `COLLECTED` / `RECOVERED` or unrequested PII uploaded in text fields.
- **Escalation Path:** Reviewer holds verification at `RECORDED`/`ATTESTED` until valid evidence reference is supplied.
- **Audit Requirements:** Embedded `evidenceReference` across append-only custody/impact logs.

## SOP 10: Recovery Outcome Review & Independent Verification
- **Responsible Role:** `PLATFORM_ADMIN` / `SUPER_ADMIN`
- **Required Inputs:** Completed passport (`/admin/passports`), supporting partner intake + recovery proof + scale weight (`measuredWeightGrams`).
- **Required Evidence:** Corroborated handover waybill + calibrated weight ticket or signed beneficiary/recycler receipt.
- **Steps:** (1) Partner/owner logs outcome in `/app/impact` (`RECORDED` or `ATTESTED`, leaving `verifiedWeightGrams: null`); (2) Admin inspects offline evidence dossier against passport timeline; (3) Admin clicks **Mark Independently Verified** in `/admin/passports` (`INDEPENDENTLY_VERIFIED`); (4) Track `verifiedWeightGrams` separately in pilot audit sheet until `AdminImpact` review UI is added (`P1` gap).
- **Expected Result:** Passport shows `Independently Verified`; reporting strictly distinguishes verified vs attested/recorded figures.
- **Failure Conditions:** Weight discrepancy `> 10%` or missing end-disposition proof.
- **Escalation Path:** Keep out of verified outcome totals; trigger SOP 12 fraud/claim review.
- **Audit Requirements:** `PASSPORT_INDEPENDENTLY_VERIFIED` + `IMPACT_RECORD_CREATED` in `auditLogs`.

## SOP 11: Dispute Management
- **Responsible Role:** Buyer / Seller / Partner (initiate) + `PLATFORM_ADMIN` / `SUPER_ADMIN` (review)
- **Required Inputs:** Transaction ID (`/app/transactions`) or Passport ID (`/app/passports/:id`), written factual summary.
- **Required Evidence:** Handover logs, enquiry terms, weight slips, communications.
- **Steps:** (1) Affected party clicks **Mark DISPUTED** in `/app/transactions` or logs `DISPUTED` custody event; (2) `PLATFORM_ADMIN` inspects `/admin/transactions` & `/admin/marketplace`, suspending public listing if active; (3) Parties resolve offline within 5 business days with coordinator mediation; (4) Record resolution custody/transaction status (`CANCELLED` or `AGREED`/`COMPLETED` with proof).
- **Expected Result:** Active public marketplace exposure halted immediately while dispute is traced cleanly.
- **Failure Conditions:** Unresolved dispute > 10 business days or allegation of fraud/theft.
- **Escalation Path:** Escalate to `SUPER_ADMIN` + incident response (`DATA_GOVERNANCE_AND_PRIVACY.md`).
- **Audit Requirements:** `TRANSACTION_STATUS_UPDATED`, `LISTING_MODERATED` (`auditLogs`).

## SOP 12: Incident Escalation
- **Responsible Role:** Any User / Coordinator (report) → `PLATFORM_ADMIN` / `SUPER_ADMIN` (contain)
- **Required Inputs:** Timestamp, affected UID/org/passport/listing ID, incident category (see `DATA_GOVERNANCE_AND_PRIVACY.md` §4).
- **Required Evidence:** Screenshots, `/admin/audit` extracts, physical safety notes.
- **Steps:** (1) Contain within `< 1 hour` (`Suspend` user in `/admin/users`, `Suspend` partner in `/admin/partners`, `Suspend Listing` in `/admin/marketplace`); (2) Investigate via `/admin/audit`; (3) Document root cause; (4) Notify affected parties (and evaluate 72h NDPC notice if personal data breached).
- **Expected Result:** Compromised actor/partner/listing blocked instantaneously at Firestore Rules level.
- **Failure Conditions:** Delayed admin availability → use documented `SUPER_ADMIN` recovery runbook (`ADMINISTRATOR_RUNBOOK.md`).
- **Audit Requirements:** `USER_SUSPENDED`, `PARTNER_VERIFICATION_UPDATED`, `LISTING_MODERATED` in `auditLogs`.

## SOP 13: Pilot Reporting
- **Responsible Role:** Org `AUDITOR` / `ORGANIZATION_ADMIN` (org exports) & Pilot Coordinator / `SUPER_ADMIN` (cohort summary)
- **Required Inputs:** `/app/impact` deduplicated summary, `/app/audit` CSV, `/admin/*` counts.
- **Required Evidence:** Underlying `impactRecords`, `assessments`, verified `partners`, and `organisations` counts.
- **Steps:** (1) Verify no duplicate `resourceId` entries (`aggregateImpactRecords`); (2) Export CSVs from `/app/impact` and `/app/audit`; (3) Compile weekly/30/60/90-day cohort report keeping **Registered / Assessed / Reused / Repaired / Refurbished / Recycled / Pending / Unresolved** in separate columns and separating Estimated vs Measured vs Verified kg.
- **Expected Result:** Transparent, evidence-backed pilot evaluation package ready for institutional partners and Phase 2 go/no-go review.
- **Failure Conditions:** Mixing estimated weight with verified weight or counting unregistered/unreviewed claims as verified impact.
- **Escalation Path:** Hold report publication until Coordinator + `SUPER_ADMIN` sign off reconciliations.
- **Audit Requirements:** Dated exported CSV snapshots archived with methodology version (`1.0.0`).
