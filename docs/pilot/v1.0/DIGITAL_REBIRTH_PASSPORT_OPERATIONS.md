# REBIRTH OS — Pilot Operations v1.0: Digital Rebirth Passport Operations

**Identifier Format:** `REB-COUNTRY-YEAR-UNIQUEID` (e.g., `REB-NG-2026-A1B2C3D4`, validated by `DRP_ID_REGEX`)  
**Code References:** `src/domain/passport.ts`, `src/services/passportService.ts`, `src/features/passports/PassportDetailPage.tsx`, `src/features/passports/PublicPassportPage.tsx`

---

## 1. Nine-Stage Operational Passport Lifecycle

| Stage | Operational Activity | System Record & Lifecycle State | Governing Verification Tier |
| :-: | :--- | :--- | :---: |
| **1** | **Asset Identified** | Pre-registration physical asset inventory & serial check by owner/custodian. | Offline |
| **2** | **Asset Registered** | `resources/{id}` created (`REGISTERED`, `ownershipDeclared: true`, `consentAcceptedAt`). | Owner Declaration |
| **3** | **Assessment Completed** | `assessments/{id}` created (`rulesVersion: 1.0.0`), resource transitions to `ASSESSED`. | `DETERMINISTIC_RULES` |
| **4** | **Passport Issued** | `passports/{id}` + `publicPassports/{passportNumber}` + genesis `REGISTERED` custody event written; QR generated. | `RECORDED` |
| **5** | **Recovery Pathway Selected** | Matching recommendation (`rankRecoveryPartners`) / verified marketplace listing (`LISTED` / `MATCHED`). | Matched / Active |
| **6** | **Custody Event Recorded** | Sending/receiving handover logged as `CUSTODY_TRANSFERRED` / `COLLECTED` (`passports/{id}/events`). | `RECORDED` or `ATTESTED` |
| **7** | **Recovery Activity Documented** | Partner logs `IN_PROCESSING` → `RECOVERED` with weighed mass & documentary evidence ref. | `ATTESTED` |
| **8** | **Outcome Reviewed** | Authorised `PLATFORM_ADMIN` / `SUPER_ADMIN` reviews evidence dossier in `/admin/passports`. | `INDEPENDENTLY_VERIFIED` *(if approved)* |
| **9** | **Passport Lifecycle Updated** | Final outcome (`REUSED`, `REPAIRED`, `REFURBISHED`, `RECYCLED`, or `UNRECOVERABLE`) reflected cleanly. | Audit-logged |

All transitions are validated against `canTransitionLifecycleStatus()` (`src/domain/lifecycle.ts`), permitting terminal/exceptional branches (`SUSPENDED`, `CANCELLED`, `DISPUTED`, `UNRECOVERABLE`).

---

## 2. Public vs Private Passport Data Boundary

### Private Tenant-Scoped Record (`passports/{passportId}`)
Readable **only** by the asset owner, active members of the owning organisation (`isOrgMember`), or `PLATFORM_ADMIN` / `SUPER_ADMIN` (`firebase/firestore.rules` L201):
- Contains `ownerUid`, `organisationId`, `currentCustodianId`, `recoveryPartnerId`, and nested `events` containing `actorUid`, `evidenceReference`, and `notes`.

### Public PII-Redacted QR Projection (`publicPassports/{passportNumber}`)
Readable individually via exact QR passport number lookup (`allow get: if true`), with collection scanning strictly blocked (`allow list: if false`):
- Strictly whitelisted via `sanitizePublicPassport()` and Firestore Rules (`keys().hasOnly(...)`) to:
  `passportId`, `passportNumber`, `resourceTitle`, `categoryId`, `manufacturer`, `model`, `condition`, `currentStatus`, `verificationLevel`, `finalOutcome`, `createdAt`, `updatedAt`, plus timeline entries containing only `eventType`, `timestamp`, `location`, `verificationLevel`, `eventHash`, `previousEventHash`, and `schemaVersion`.
- **Never Exposed Publicly:** Owner UIDs, actor UIDs, emails, personal names, internal custodian IDs, private notes, or external document URLs.
- **Privacy Rule for Public `location`:** Operators and partners **MUST** enter location at city/state granularity only (e.g., `"Dutse, Jigawa, NG"`), never residential street addresses or GPS coordinates.

---

## 3. Honest Cryptographic Integrity Statement

- Every custody event serializes a versioned canonical JSON payload (`schemaVersion: '1.0'`) containing `previousEventHash` (`GENESIS` for event 0) and computes a client-side **SHA-256** digest (`computeCustodyEventHash`), verifiable on `/app/passports/:passportId` via `verifyCustodyEventChain()`.
- **Mandatory Integrity Disclosure:** A client-side SHA-256 hash chain makes post-hoc tampering *detectable* (tamper-evident), **NOT** cryptographically proven against physical-world fabrication or initial false entry. REBIRTH OS must never market client hashes as blockchain-verified, immutable ledger proof, or independent physical truth.

---

## 4. Known Pilot Gaps (Zero-Rules / Proposed)

- **Proposed Phase 2 (`P1`):** Convert multi-document passport creation (`passports`, `events`, `resources`, `publicPassports`) and event append updates in `src/services/passportService.ts` from sequential writes to atomic `writeBatch()` to prevent partial failure states on unstable mobile networks.
- **Existing Verified:** Public QR redaction (`tests/unit/passportProjection.test.tsx`), SHA-256 tamper verification (`tests/unit/passport.test.ts`), and emulator rules (`D.1`, `D.2`, `E.1`).
