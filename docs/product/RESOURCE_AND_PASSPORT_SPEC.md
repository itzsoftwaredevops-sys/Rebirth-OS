# Resource, Assessment & Digital Rebirth Passport Specification

**Project:** REBIRTH OS (Byzantine Nexus NG)  
**Domain:** Electrical and Electronic Equipment (EEE)

---

## 1. Resource Registration Data Contract

Every resource (`resources/{resourceId}`) must satisfy the following schema:

| Field | Type | Required | Validation / Notes |
| :--- | :--- | :---: | :--- |
| `title` | `string` | Yes | 3–140 chars; concise resource name |
| `description` | `string` | Yes | 10–2000 chars; includes damage/defect notes |
| `categoryId` | `string` | Yes | Must match active entry in `categories` (e.g., `laptops`, `monitors`, `printers`, `mobile-devices`, `networking`, `office-electronics`, `other-eee`) |
| `manufacturer` | `string \| null` | Optional | Brand/OEM where known |
| `model` | `string \| null` | Optional | Model identifier where known |
| `condition` | `enum` | Yes | `WORKING`, `MINOR_FAULT`, `MAJOR_FAULT`, `NON_FUNCTIONAL`, `PARTS_ONLY`, `HAZARDOUS_DAMAGED` |
| `approximateAgeYears` | `number \| null` | Optional | `0–50`, where known |
| `quantity` | `integer` | Yes | `>= 1` |
| `estimatedWeightGrams` | `integer \| null` | Optional | `> 0`, stored in grams (display converts per measurement system) |
| `measuredWeightGrams` | `integer \| null` | Optional | Populated only upon physical weighing by partner/org |
| `countryCode` | `string` | Yes | ISO 3166-1 alpha-2 (e.g., `NG`) |
| `region` | `string` | Yes | State/province (e.g., `Lagos`) |
| `city` | `string` | Yes | City/LGA (e.g., `Ikeja`) |
| `recoveryPreference` | `enum` | Yes | `REUSE`, `REPAIR`, `REFURBISH`, `RECYCLE`, `SELL`, `DONATE`, `ASSESS_FIRST` |
| `ownershipDeclared` | `boolean` | Yes | Must be `true` (explicit ownership/authority declaration) |
| `evidenceReferences` | `array<object>` | Optional | Structured metadata `{ label, referenceType, uriOrRef, capturedAt }` (no paid Cloud Storage required for Spark pilot) |
| `contactPreferences` | `object` | Yes | `{ allowInAppMessages: boolean, preferredWindow?: string }` (kept private from public passport) |
| `consentAcceptedAt` | `UTC Timestamp` | Yes | Explicit submission consent timestamp |
| `lifecycleStatus` | `enum` | System | Initialized to `REGISTERED` |
| `visibility` | `enum` | Yes | `PRIVATE_ORG` (default) or `PUBLIC_MARKETPLACE` (only when explicitly listed) |

---

## 2. Resource Lifecycle State Machine

### Standard Progression
```text
REGISTERED → ASSESSED → LISTED → MATCHED → COLLECTED → IN_PROCESSING → RECOVERED
```

### Valid State Transitions Table

| From State | Allowed Next States |
| :--- | :--- |
| `REGISTERED` | `ASSESSED`, `CANCELLED`, `SUSPENDED` |
| `ASSESSED` | `LISTED`, `MATCHED`, `UNRECOVERABLE`, `CANCELLED`, `SUSPENDED` |
| `LISTED` | `MATCHED`, `CANCELLED`, `SUSPENDED` |
| `MATCHED` | `COLLECTED`, `LISTED` (re-listed if match cancelled), `DISPUTED`, `CANCELLED`, `SUSPENDED` |
| `COLLECTED` | `IN_PROCESSING`, `DISPUTED`, `SUSPENDED` |
| `IN_PROCESSING` | `RECOVERED`, `UNRECOVERABLE`, `DISPUTED`, `SUSPENDED` |
| `DISPUTED` | `MATCHED`, `COLLECTED`, `IN_PROCESSING`, `RECOVERED`, `UNRECOVERABLE`, `CANCELLED`, `SUSPENDED` |
| `SUSPENDED` | Previous non-terminal state (admin only) or `CANCELLED` |
| `RECOVERED`, `UNRECOVERABLE`, `CANCELLED` | Terminal (no ordinary transitions; admin audit annotation only) |

All transitions must be validated by a shared pure domain state-machine function (`canTransitionLifecycleStatus`) covered by unit tests.

---

## 3. Digital Rebirth Passport (DRP) Specification

### 3.1 Identifier Format
```text
REB-<COUNTRY>-<YEAR>-<UNIQUEID>
```
- Example: `REB-NG-2026-000104`
- `<COUNTRY>`: 2-letter ISO country code (`[A-Z]{2}`).
- `<YEAR>`: 4-digit UTC registration year.
- `<UNIQUEID>`: Zero-padded 6+ character unique identifier ensuring global uniqueness within the platform.

### 3.2 Three-Tier Verification Model
1. `RECORDED` — Submitted by a user or organisation (self-reported).
2. `ATTESTED` — Confirmed by a platform-verified recovery partner (`RECOVERY_PARTNER`, `REPAIR_TECHNICIAN`, or `REFURBISHER`).
3. `INDEPENDENTLY_VERIFIED` — Evidence reviewed and approved by a `PLATFORM_ADMIN` / `SUPER_ADMIN` or accredited verification process.

> **UI Rule:** Every passport and custody event must render a distinct badge for its verification tier. `RECORDED` must never be styled or labeled as verified.

### 3.3 Tamper-Evident Event Chaining (Client-Side SHA-256)
Each append-only event in `passports/{passportId}/events/{eventId}` stores:
- `schemaVersion` (e.g., `"1.0"`)
- `previousEventHash` (`"GENESIS"` for the first event, or prior event's `eventHash`)
- `eventHash` = `SHA-256(canonicalJson({ schemaVersion, passportId, eventType, previousCustodianId, newCustodianId, actorUid, organisationId, timestamp, location, evidenceReference, verificationLevel, previousEventHash }))`

**Disclosure Rule:** Client-side SHA-256 chaining is tamper-evident only; it is **not** proof that a physical event occurred and must never be marketed as blockchain-verified or immutable.

### 3.4 Public vs. Private Passport Projection
- **Public (`/passport/:passportNumber`):** Passport ID, resource title/category/manufacturer/model/condition, registration date, current lifecycle status, verification tier badge, recovery outcome, and sanitized custody timeline (event type, timestamp, city/region, verification tier).
- **Strictly Redacted from Public:** Personal emails, phone numbers, street addresses, identity documents, actor UIDs, and confidential transaction pricing.

---

## 4. Deterministic Assessment Rules Specification

### Inputs
- `categoryId`, `condition`, `approximateAgeYears`, `damageDescription`, `powersOn`, `isComplete`, `availableParts`, `repairHistory`, `hazardousIndicators` (swollen/leaking battery, cracked CRT glass, burnt PCB/chemical odor, mercury lamp), `evidenceCount`.

### Outputs
- `recommendation`: `REUSE_CANDIDATE` | `REPAIR_CANDIDATE` | `REFURBISHMENT_CANDIDATE` | `RECYCLING_CANDIDATE` | `SPECIALIST_REVIEW_REQUIRED`
- `confidenceScore`: `0–100` (reflecting rule certainty + evidence completeness)
- `evidenceCompleteness`: `0–100`
- `reasoning`: Array of explicit, human-readable rule explanations
- `missingInformation`: Array of optional fields that would improve confidence
- `safetyWarnings`: Array of explicit safety/data-wiping warnings
- `humanReviewRequired`: `boolean` (always `true` when `hazardousIndicators` are present or `condition == 'HAZARDOUS_DAMAGED'`)
- `rulesVersion`: Semantic version string (e.g., `"1.0.0"`)
