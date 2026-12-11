# REBIRTH OS — Cloud Firestore Database Schema

**Version:** 1.0  
**Database:** Cloud Firestore (Native Mode, Firebase Spark Plan)

---

## 1. Design Principles

- **Multi-Tenant Isolation:** Every organisation-owned document includes `organisationId`.
- **No Unbounded Arrays:** Growing child collections (`members`, `events`, `auditLogs`, `notifications`) are modeled as subcollections or dedicated top-level collections with cursor pagination.
- **Public/Private Separation:** Public passport views and published marketplace listings expose only explicitly approved non-sensitive fields.
- **UTC & Minor Units:** All timestamps use UTC ISO strings or Firestore `Timestamp`s; all monetary values use integer minor units (`askingPriceMinor`, `agreedAmountMinor`, `economicValueMinor`) paired with ISO 4217 `currencyCode`.

---

## 2. Core Collections

### 2.1 Identity & Organisations
- `users/{uid}`
  - `uid`, `displayName`, `email`, `countryCode`, `locale`, `platformRole` (`USER` | `PLATFORM_ADMIN` | `SUPER_ADMIN` — server/admin-provisioned only), `status` (`ACTIVE` | `SUSPENDED` | `DELETION_REQUESTED`), `createdAt`, `updatedAt`.
- `organisations/{orgId}`
  - `name`, `legalName`, `organisationType`, `countryCode`, `currencyCode`, `address`, `verificationStatus` (`PENDING` | `VERIFIED` | `REJECTED` | `SUSPENDED`), `createdByUid`, `createdAt`, `updatedAt`.
- `organisations/{orgId}/members/{uid}`
  - `uid`, `email`, `displayName`, `role` (one of the 8 org/user roles), `membershipStatus` (`ACTIVE` | `INVITED` | `SUSPENDED` | `REMOVED`), `joinedAt`, `invitedBy`.

### 2.2 Resources & Assessments
- `resources/{resourceId}`
  - `ownerUid`, `organisationId`, `categoryId`, `title`, `description`, `manufacturer`, `model`, `condition`, `approximateAgeYears`, `quantity`, `estimatedWeightGrams`, `measuredWeightGrams`, `countryCode`, `region`, `city`, `recoveryPreference`, `ownershipDeclared`, `evidenceReferences`, `contactPreferences`, `consentAcceptedAt`, `lifecycleStatus`, `visibility` (`PRIVATE_ORG` | `PUBLIC_MARKETPLACE`), `createdAt`, `updatedAt`.
- `assessments/{assessmentId}`
  - `resourceId`, `organisationId`, `assessorUid`, `assessmentMethod` (`DETERMINISTIC_RULES`), `rulesVersion`, `recommendation`, `confidenceScore`, `reasoning`, `missingInformation`, `safetyWarnings`, `evidenceCompleteness`, `humanReviewRequired`, `createdAt`.

### 2.3 Digital Rebirth Passports & Chain of Custody
- `passports/{passportId}`
  - `resourceId`, `organisationId`, `passportNumber` (`REB-COUNTRY-YEAR-UNIQUEID`), `resourceTitle`, `categoryId`, `manufacturer`, `model`, `condition`, `currentStatus`, `currentCustodianId`, `recoveryPartnerId`, `verificationLevel` (`RECORDED` | `ATTESTED` | `INDEPENDENTLY_VERIFIED`), `finalOutcome`, `publicVisibility` (`PUBLIC` | `PRIVATE`), `latestEventHash`, `createdAt`, `updatedAt`.
- `passports/{passportId}/events/{eventId}` *(Append-only)*
  - `eventType`, `previousCustodianId`, `newCustodianId`, `actorUid`, `organisationId`, `timestamp`, `location`, `evidenceReference`, `notes`, `verificationLevel`, `previousEventHash`, `eventHash`, `schemaVersion`.

### 2.4 Circular Marketplace & Partners
- `listings/{listingId}`
  - `resourceId`, `passportId`, `sellerUid`, `organisationId`, `listingType` (`PRODUCT` | `RESOURCE` | `RECOVERY_SERVICE`), `categoryId`, `title`, `description`, `condition`, `askingPriceMinor`, `currencyCode`, `countryCode`, `region`, `status` (`DRAFT` | `PUBLISHED` | `RESERVED` | `IN_NEGOTIATION` | `AGREED` | `COMPLETED` | `CANCELLED` | `EXPIRED` | `DISPUTED`), `publishedAt`, `expiresAt`, `createdAt`, `updatedAt`.
- `transactions/{transactionId}`
  - `listingId`, `resourceId`, `buyerUid`, `sellerUid`, `organisationId`, `transactionStatus`, `agreedAmountMinor`, `currencyCode`, `notes`, `createdAt`, `updatedAt`, `completedAt`.
- `partners/{partnerId}`
  - `organisationId`, `organisationName`, `partnerType` (`RECOVERY_PARTNER` | `REPAIR_TECHNICIAN` | `REFURBISHER`), `capabilities`, `handlesHazardous`, `serviceRegions`, `countryCode`, `verificationStatus`, `verificationExpiresAt`, `permitReference`, `createdAt`, `updatedAt`.

### 2.5 Impact Intelligence
- `impactRecords/{recordId}`
  - `resourceId`, `passportId`, `organisationId`, `outcomeType` (`REUSED` | `REPAIRED` | `REFURBISHED` | `RECYCLED`), `measuredWeightGrams`, `estimatedWeightGrams`, `verifiedWeightGrams`, `economicValueMinor`, `currencyCode`, `evidenceReference`, `methodologyVersion`, `verificationLevel`, `createdAt`.

### 2.6 Supporting Collections
- `notifications/{notificationId}` — Scoped to `recipientUid`.
- `invitations/{invitationId}` — Org membership invitations with expiry.
- `disputes/{disputeId}` — Marketplace/custody disputes.
- `supportTickets/{ticketId}` — Public/authenticated support enquiries.
- `auditLogs/{logId}` — Append-only audit records (`actorUid`, `organisationId`, `action`, `targetCollection`, `targetId`, `metadata`, `createdAt`).
- `categories/{categoryId}` — Configurable EEE categories.
- `countryConfigurations/{countryCode}` — Currency, locale, measurement system, regulatory profile.
- `platformConfigurations/{configId}` — Feature flags, pilot-free billing mode.
- `subscriptionRecords/{recordId}` — Configurable subscription state (inactive during pilot).

---

## 3. Composite Indexes

Defined in [firebase/firestore.indexes.json](./firebase/firestore.indexes.json) to support paginated queries without full-collection scans:
- `resources`: `(organisationId ASC, createdAt DESC)`, `(organisationId ASC, lifecycleStatus ASC, createdAt DESC)`
- `passports`: `(organisationId ASC, createdAt DESC)`, `(passportNumber ASC)`
- `listings`: `(status ASC, countryCode ASC, publishedAt DESC)`, `(status ASC, categoryId ASC, publishedAt DESC)`
- `transactions`: `(organisationId ASC, createdAt DESC)`, `(buyerUid ASC, createdAt DESC)`
- `impactRecords`: `(organisationId ASC, createdAt DESC)`
- `auditLogs`: `(organisationId ASC, createdAt DESC)`
- `notifications`: `(recipientUid ASC, createdAt DESC)`
