# REBIRTH OS — Pilot Operations v1.0: Chain of Custody Standard

**Code References:** `src/domain/types.ts` (`CustodyEvent`), `src/services/passportService.ts`, `firebase/firestore.rules` (`L234-336`), `tests/security/firestore.rules.test.ts` (`E.1`)

---

## 1. Three-Tier Verification Architecture (Strictly Preserved)

| Tier Constant | Display Badge | Authorised Creators | Operational Meaning |
| :--- | :--- | :--- | :--- |
| **`RECORDED`** | `Self-Recorded (Unverified)` | Asset owner or active non-auditor org member | Submitted event awaiting partner confirmation or audit. **Zero independent proof implied.** |
| **`ATTESTED`** | `Partner Attested` | Verified `RECOVERY_PARTNER`, `REPAIR_TECHNICIAN`, or `REFURBISHER` (`isPartnerMember`) or platform admin | Authorised partner confirms physical intake, repair, refurbishment, or processing step occurred. |
| **`INDEPENDENTLY_VERIFIED`** | `Independently Verified` | `PLATFORM_ADMIN` or `SUPER_ADMIN` only (`isPlatformAdmin()`) | Admin/reviewer inspected documentary evidence (weighbridge slip, signed waybill, recovery certificate) and upgraded verification status. |

**Anti-Inflation Rule:** Submitting a custody event, recording an organisation action, or generating a SHA-256 hash **NEVER** automatically promotes an asset or passport to `ATTESTED` or `INDEPENDENTLY_VERIFIED`. Firestore Rules actively reject (`PERMISSION_DENIED`) any attempt by an ordinary user to write `ATTESTED` or by a non-admin to write `INDEPENDENTLY_VERIFIED`.

---

## 2. Mandatory Custody Event Fields & Mapping

Every custody event recorded on `passports/{passportId}/events/{eventId}` captures:
1. **Asset / Passport Reference:** `passportId` (linked to `resourceId` and `passportNumber`).
2. **Sending & Receiving Parties:** `previousCustodianId` and `newCustodianId`.
3. **Event Type:** `REGISTERED`, `ASSESSED`, `LISTED`, `MATCHED`, `COLLECTED`, `IN_PROCESSING`, `RECOVERED`, `DISPUTED`, `VERIFICATION_UPDATED`, or `CUSTODY_TRANSFERRED`.
4. **Timestamp:** UTC ISO-8601 timestamp (`new Date().toISOString()`).
5. **Privacy-Safe Location:** `location` formatted at **city, state, country** level (`"Dutse, Jigawa, NG"`), never private residential street addresses.
6. **Evidence Reference (`evidenceReference`):** Dated physical receipt number, weighbridge ticket ID, batch manifest ID, or institutional handover memo reference (`null` only for initial `REGISTERED`/`ASSESSED` system transitions; **mandatory** for `COLLECTED`, `IN_PROCESSING`, and `RECOVERED`).
7. **Responsible Actor & Org Scope:** `actorUid` (must equal authenticated `request.auth.uid` in rules) and `organisationId`.
8. **Verification & Integrity Chain:** `verificationLevel`, `previousEventHash`, `eventHash`, and `schemaVersion`.
9. **Reviewer Provenance:** For `INDEPENDENTLY_VERIFIED` upgrades, `/admin/passports` records `PASSPORT_INDEPENDENTLY_VERIFIED` in append-only `auditLogs` identifying `actorUid` (reviewer) and timestamp.

---

## 3. Immutability & Dispute Correction Rules

- Custody event subcollections (`passports/{id}/events` and `publicPassports/{num}/events`) enforce `allow update, delete: if false` for all users including admins.
- **Handling Mistakes:** If a participant enters an erroneous weight, custodian ID, or event type, do **not** attempt database edits. Log a corrective custody event (`DISPUTED` or follow-up `CUSTODY_TRANSFERRED` referencing the prior event hash in `notes`) and escalate for `PLATFORM_ADMIN` review.

---

## 4. Verification Status

- **Existing Verified:** Append-only event rules, `ATTESTED` / `INDEPENDENTLY_VERIFIED` privilege boundaries (`tests/security/firestore.rules.test.ts` `E.1`), and SHA-256 chain validator (`PassportDetailPage.tsx`).
- **Operator Actions Required:** Enforce city/state location convention and physical handover receipt numbering during Dutse pilot onboarding.
