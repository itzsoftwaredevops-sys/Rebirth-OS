# REBIRTH OS — Product Requirements Document (PRD)

**Version:** 1.0  
**Startup:** Byzantine Nexus NG  
**Product:** REBIRTH OS (*Give Resources Another Life.*)  
**Initial Vertical:** Electrical and Electronic Equipment (EEE)  
**Primary Market:** Nigeria (International-ready architecture)  
**Primary SDG:** SDG 12 (Supporting: SDGs 9, 11, 13)  
**Deployment Target:** Firebase Spark Plan (`web.app`)

---

## 1. Product Vision & Scope

REBIRTH OS is a digital circular-economy operating platform that identifies, assesses, recovers, redistributes, and tracks underutilized resources. It connects asset owners (individuals, households, SMEs, corporations, universities, government institutions, NGOs) with verified recovery actors (repair technicians, refurbishers, licensed recyclers, and buyers).

### Four Mandatory First-Release Differentiators
1. **Digital Rebirth Passport (DRP):** Globally unique lifecycle passport (`REB-COUNTRY-YEAR-UNIQUEID`), QR resolution, and tamper-evident SHA-256 event chaining.
2. **AI-Assisted Resource Assessment:** Deterministic, explainable rules-based triage engine (no paid AI API dependency) with safety warnings and human-review escalation.
3. **Verified Recovery Chain of Custody:** Append-only custody logs distinguishing *Recorded*, *Attested*, and *Independently Verified* events.
4. **Circular Resource Marketplace:** Listings, transparent partner matching, buyer enquiries, offers, transaction lifecycle tracking, and dispute reporting.

### Initial Eligible EEE Categories
- Computers and laptops
- Monitors
- Printers
- Mobile devices
- Networking equipment
- Office electronics
- Other eligible electronic equipment

> **Hazardous Material Boundary:** Hazardous or specialist materials (e.g., damaged lithium-ion batteries, CRTs, mercury-containing components) must be flagged `SPECIALIST_REVIEW_REQUIRED` and handled exclusively through verified, appropriately licensed partners.

---

## 2. User Roles & Multi-Tenancy Summary

REBIRTH OS enforces Role-Based Access Control (RBAC) across **10 roles**:

1. `SUPER_ADMIN`
2. `PLATFORM_ADMIN`
3. `ORGANIZATION_ADMIN`
4. `BUSINESS_OWNER`
5. `RECOVERY_PARTNER`
6. `REPAIR_TECHNICIAN`
7. `REFURBISHER`
8. `INDIVIDUAL_USER`
9. `BUYER`
10. `AUDITOR`

- Accounts may belong to multiple organisations (`organisations/{orgId}/members/{uid}`), with all organisational permissions scoped strictly to the **active organisation**.
- All administrative and tenant boundaries must be enforced in **Firestore Security Rules** and trusted administrative processes—never via frontend button hiding alone.
- See [docs/product/RBAC_PERMISSION_MATRIX.md](./docs/product/RBAC_PERMISSION_MATRIX.md) for the full role × capability matrix.

---

## 3. Application Surfaces

### 3.1 Public Website (13 Surfaces)
1. Home (`/`)
2. About REBIRTH OS (`/about`)
3. How It Works (`/how-it-works`)
4. Solutions (`/solutions`)
5. Circular Marketplace (`/marketplace`) — *published public listings only*
6. Impact (`/impact`) — *methodology + verified/documented aggregate metrics only*
7. Partner With Us (`/partners`)
8. Pricing (`/pricing`) — *configurable tiers; pilot-free status disclosed until pricing validated*
9. Contact (`/contact`)
10. FAQ (`/faq`)
11. Privacy Policy (`/privacy`)
12. Terms of Service (`/terms`)
13. Authentication (`/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/verify-email`)
- Plus **Public Passport Resolution** (`/passport/:passportNumber`) exposing non-sensitive lifecycle and verification status only.

### 3.2 Authenticated Application (15 Modules)
1. Overview Dashboard (`/app`)
2. My Resources (`/app/resources`)
3. Register Resource (`/app/resources/new`)
4. Digital Rebirth Passports (`/app/passports`)
5. Resource Assessment (`/app/assessments`)
6. Marketplace (`/app/marketplace`)
7. Orders and Transactions (`/app/transactions`)
8. Recovery Tracking (`/app/recovery`)
9. Recovery Partners (`/app/partners`)
10. Impact Analytics (`/app/impact`)
11. Notifications (`/app/notifications`)
12. Organisation Management (`/app/organisation`)
13. User Management (`/app/users`)
14. Audit History (`/app/audit`)
15. Account Settings (`/app/settings`)

### 3.3 Administrative Application (10 Modules)
Accessible exclusively to `SUPER_ADMIN` and `PLATFORM_ADMIN`:
1. Platform Overview (`/admin`)
2. User Administration (`/admin/users`)
3. Organisation Verification (`/admin/organisations`)
4. Recovery Partner Verification (`/admin/partners`)
5. Marketplace Moderation (`/admin/marketplace`)
6. Passport Review (`/admin/passports`)
7. Transaction Oversight (`/admin/transactions`)
8. Reports (`/admin/reports`)
9. Audit History (`/admin/audit`)
10. Platform Configuration (`/admin/config`)

See [docs/product/ROUTE_AND_WORKFLOW_SPEC.md](./docs/product/ROUTE_AND_WORKFLOW_SPEC.md) for detailed workflows and state handling.

---

## 4. Core Functional Requirements

### 4.1 Resource Registration
Every resource registration must capture and validate:
- Resource name (`title`)
- Resource category (`categoryId`)
- Manufacturer *(where known)*
- Model *(where known)*
- Condition
- Approximate age *(where known)*
- Quantity
- Estimated weight in grams *(where available)*
- Location (`countryCode`, `region`, `city`)
- Ownership declaration (explicit attestation)
- Resource photographs or evidence reference *(metadata/external reference; local preview where supported—no paid storage assumed)*
- Desired recovery outcome (`recoveryPreference`)
- Contact preferences
- Explicit consent and UTC submission timestamp

See [docs/product/RESOURCE_AND_PASSPORT_SPEC.md](./docs/product/RESOURCE_AND_PASSPORT_SPEC.md) for full field validation, lifecycle state machine, and DRP specifications.

### 4.2 Explainable Resource Assessment
- Deterministic, versioned rules engine producing one of five outcomes: `REUSE_CANDIDATE`, `REPAIR_CANDIDATE`, `REFURBISHMENT_CANDIDATE`, `RECYCLING_CANDIDATE`, or `SPECIALIST_REVIEW_REQUIRED`.
- Output includes: suggested outcome, confidence / evidence-completeness indicator, explicit reasoning list, missing information prompts, safety warnings, and `humanReviewRequired` flag.
- AI/rules never auto-approve hazardous material handling or regulatory compliance.

### 4.3 Circular Marketplace & Matching Engine
- Supports product listings, resource listings, and recovery service listings.
- Search and filters by category, location, and condition.
- Transparent matching score computed from: category compatibility, desired recovery outcome, geographic proximity, partner capabilities, availability, condition requirements, and safety restrictions—with human-readable explanations.
- Transaction state machine: `DRAFT → PUBLISHED → RESERVED → IN_NEGOTIATION → AGREED → COMPLETED` (plus `CANCELLED`, `EXPIRED`, `DISPUTED`).
- **Pilot Payment Guardrail:** Enquiry and transaction tracking only; never collect/store payment card numbers or falsely indicate processed online payments.

### 4.4 Enterprise Management & Impact Intelligence
- Tracks registered, assessed, repaired, reused, refurbished, and recycled counts, recovered material mass, documented economic value, verified recovery outcomes, and waste diversion.
- Strictly separates `estimatedWeightGrams`, `measuredWeightGrams`, and verified weights; never treats unregistered/unrecovered assets as diverted waste.
- Prevents double counting across organisations and lifecycle events.
- Records methodology version for all impact calculations and provides CSV exports.

---

## 5. Non-Functional Requirements (NFRs)

| Category | Requirement |
| :--- | :--- |
| **Design & Responsiveness** | Mobile-first responsive UI with restrained enterprise palette, clear hierarchy, and accessible contrast/keyboard navigation (WCAG 2.1 AA target). |
| **Security & Tenant Isolation** | Firebase Auth (email/password; no phone-auth dependency), Firestore Security Rules enforcing RBAC and `organisationId` isolation, suspended-account blocks, and append-only audit logs. |
| **Validation & Error Handling** | Shared Zod schemas across forms and service layers; explicit loading, empty, success, and sanitized error states (no auth enumeration). |
| **Internationalisation Readiness** | All core records support `countryCode`, ISO `currencyCode` (integer minor units), UTC timestamps, `locale`, `region`, measurement system, and configurable country/regulatory profiles. Never hardcode `NGN`. |
| **Performance & Spark Controls** | Paginated Firestore queries, no unbounded listeners or full-collection scans, composite indexes defined, TanStack Query caching. |
| **Offline & Zero-Paid-AI Resilience** | Public informational routes degrade gracefully; deterministic assessment works 100% locally without external paid AI APIs. |
| **Auditability** | All critical state transitions (org creation, invites, role changes, resource registration, passport creation, custody transfer, verification, publication, transaction completion, suspension) write append-only `auditLogs`. |

---

## 6. Product Integrity & Anti-Fabrication Constraints

- Never display a *Recorded* custody event as *Independently Verified*.
- Never market client-side SHA-256 hash chaining as "blockchain-verified" or "immutable".
- Never guarantee recovery value, buyer availability, or unsupported sustainability certifications.
- Never expose private contact details, identity documents, or confidential transaction terms on public passport pages.
