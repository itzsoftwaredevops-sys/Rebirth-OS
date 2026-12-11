# RBAC Permission Matrix & Multi-Tenancy Specification

**Project:** REBIRTH OS (Byzantine Nexus NG)  
**Enforcement Layer:** Cloud Firestore Security Rules + Trusted Administrative Processes (never frontend-only)

---

## 1. Role Definitions (10 Roles)

| Role | Scope | Description | Provisioning Rule |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | Global | Full platform governance, admin provisioning, platform configuration, emergency suspension | Trusted server/CLI provisioning only (never self-assigned) |
| `PLATFORM_ADMIN` | Global | Org/partner verification, marketplace moderation, passport review, transaction oversight, user suspension | Assigned only by `SUPER_ADMIN` |
| `ORGANIZATION_ADMIN` | Active Org | Full management of own organisation, members, invitations, resources, passports, and impact reports | Creator of org or assigned by `ORGANIZATION_ADMIN` / `PLATFORM_ADMIN` |
| `BUSINESS_OWNER` | Active Org | SME/corporate owner managing company resources, listings, recovery requests, and reports | Org member role |
| `RECOVERY_PARTNER` | Active Org (Verified) | Licensed recycler / recovery operator receiving matched WEEE leads and attesting custody/recovery events | Requires admin verification (`partners/{id}.verificationStatus == 'VERIFIED'`) for hazardous/attested actions |
| `REPAIR_TECHNICIAN` | Active Org / Individual | Skilled technician accepting repair leads, logging repair custody events, and listing repair services | Standard or verified partner role (blocked from hazardous WEEE) |
| `REFURBISHER` | Active Org | Refurbishment operator sourcing batches, logging refurbishment custody, and publishing graded listings | Standard or verified partner role (blocked from hazardous WEEE unless licensed) |
| `INDIVIDUAL_USER` | Personal / Own Records | Individual/household registering own resources, running assessments, viewing own passports, transacting | Default role on self-registration |
| `BUYER` | Personal / Active Org | Circular marketplace buyer making enquiries, offers, and tracking orders/disputes | Standard user role |
| `AUDITOR` | Active Org (Read-Only) | Read-only access to organisation resources, passports, custody events, impact records, and audit logs | Assigned by `ORGANIZATION_ADMIN` or `PLATFORM_ADMIN` |

---

## 2. Multi-Tenancy & Account Status Rules

1. **Active Organisation Scoping:** Every organisation-owned document carries `organisationId`. Users may hold memberships in multiple organisations (`organisations/{orgId}/members/{uid}`), but every read/write is authorized strictly against an active membership (`membershipStatus == 'ACTIVE'`) in that document's `organisationId`.
2. **Suspended Accounts:** If `users/{uid}.status == 'SUSPENDED'`, Firestore Security Rules deny **all** protected writes and privileged reads (account may only view suspension notice / sign out).
3. **Zero Privilege Escalation:** Client writes cannot set or mutate `SUPER_ADMIN` or `PLATFORM_ADMIN` flags, `verificationStatus`, or `verificationLevel == 'INDEPENDENTLY_VERIFIED'`.
4. **Append-Only Integrity:** `passports/{passportId}/events/{eventId}` and `auditLogs/{logId}` deny `update` and `delete` for all ordinary users.

---

## 3. Capability × Role Permission Matrix

Legend: **G** = Global, **O** = Active Org Only, **S** = Self / Own Records Only, **P** = Published Public Only, **R** = Read-Only, **A** = Append-Only, **—** = Denied.

| Capability / Module | SUPER_ADMIN | PLATFORM_ADMIN | ORG_ADMIN | BUSINESS_OWNER | RECOVERY_PARTNER | REPAIR_TECH | REFURBISHER | INDIVIDUAL | BUYER | AUDITOR |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **View Public Pages & Published Listings** | G | G | P | P | P | P | P | P | P | P |
| **Register & Manage Resources** | G | G (R/Mod) | O | O | O | O/S | O | S | — | O (R) |
| **Run Resource Assessment** | G | G | O | O | O | O/S | O | S | — | O (R) |
| **Create Digital Rebirth Passport** | G | G | O | O | O | O/S | O | S | — | O (R) |
| **Append Custody Event (`RECORDED`)** | G (A) | G (A) | O (A) | O (A) | O (A) | O/S (A) | O (A) | S (A) | — | — |
| **Attest Custody Event (`ATTESTED`)** | G (A) | G (A) | — | — | O (Verified) | O (Verified) | O (Verified) | — | — | — |
| **Mark `INDEPENDENTLY_VERIFIED`** | G | G | — | — | — | — | — | — | — | — |
| **Publish / Manage Marketplace Listings** | G (Mod) | G (Mod) | O | O | O | O/S | O | S | — | O (R) |
| **Create Buyer Enquiries / Offers / Orders** | G | G (R) | O | O | O | O/S | O | S | S/O | O (R) |
| **View Impact Analytics & Export CSV** | G | G | O | O | O | O/S | O | S | — | O (R) |
| **Manage Organisation & Invitations** | G | G | O | O (Limited) | O (Admin only) | — | — | — | — | O (R) |
| **View Organisation Audit History** | G (R) | G (R) | O (R) | O (R) | O (R) | S (R) | O (R) | S (R) | S (R) | O (R) |
| **Verify Organisations & Recovery Partners** | G | G | — | — | — | — | — | — | — | — |
| **Moderate Marketplace & Review Passports** | G | G | — | — | — | — | — | — | — | — |
| **Suspend / Unsuspend Users** | G | G | — | — | — | — | — | — | — | — |
| **Manage Platform & Country Configuration** | G | G (Limited) | — | — | — | — | — | — | — | — |
| **Assign `PLATFORM_ADMIN` / `SUPER_ADMIN`** | G | — | — | — | — | — | — | — | — | — |
