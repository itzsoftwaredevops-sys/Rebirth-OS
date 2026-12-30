# REBIRTH OS — Phase 3B.6: C-6 Cross-Tenant Impact Record Referential Remediation

**Date (UTC):** `2026-12-12T14:40Z`  
**Findings Covered:** `C-6` (Original Phase 3A `F03-7` — **P2**), plus `C-3` (`F03-4`) impact review-history tightening  
**Target Environment:** Local working tree on `main` (`HEAD = 138c5c5747fe3b35d01a30861aba945d3dd9d3a3`); live `2feb021` **NOT modified**

---

## 1. Root Cause Summary (from Phase 3B.5)

1. Previous `impactRecords` create Rules in [`firebase/firestore.rules`](../../../../firebase/firestore.rules) checked `exists(/databases/$(database)/documents/passports/$(passportId))` and `exists(/databases/$(database)/documents/resources/$(resourceId))` independently, without verifying that the passport actually belonged to that resource (`passport.resourceId == resourceId`) or that the caller belonged to that passport/resource tenant. Because `passportId` and `resourceId` are discoverable on `publicPassports`, an authenticated attacker could attach an impact claim to another organisation's passport or pair an unrelated passport and resource.
2. Impact `reviewHistory` Rules verified monotonically increasing list size (`size() == prev.size() + 1`) and `hasAll(prev)`, but did not inspect the newly appended trailing map entry for `decision`, `reviewerUid == request.auth.uid`, and `reviewedAt`.

---

## 2. Implemented Remediation

### A. Firestore Rules Cross-Tenant & Reference Binding ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L628))
Inside `match /impactRecords/{recordId}`:
- **Mandatory Document Relationship Check:** Reads backing `passportDoc = get(/databases/$(database)/documents/passports/$(request.resource.data.passportId)).data` and `resourceDoc = get(/databases/$(database)/documents/resources/$(request.resource.data.resourceId)).data` and requires:
  - `passportDoc.resourceId == request.resource.data.resourceId`
  - `request.resource.data.organisationId == resourceDoc.organisationId`
- **Caller Tenant Authorisation:** Requires the creating active user to be `resourceDoc.ownerUid == request.auth.uid || (resourceDoc.organisationId != null && isActiveOrgMember(resourceDoc.organisationId))`.
- **Optional Post-Create Immutability & Trailing Review History Entry (`C-3`):** Preserves immutable `passportId`, `resourceId`, `organisationId`, and `createdByUid` on update, enforces trimmed non-whitespace rationale (`hasTrimmedMin(..., 5)`), and verifies the newly appended trailing `reviewHistory[prev.size()]` entry has `reviewerUid == request.auth.uid`, valid `decision`, and `reviewedAt`.

### B. Client Input Guard ([`src/services/impactService.ts`](../../../../src/services/impactService.ts))
- Enforces trimmed non-empty identifiers (`resourceId`, `passportId`) and optional positive integer `estimatedWeightGrams` validation before submission.

---

## 3. Emulator Attack & Verification Evidence

Verified in Firestore Emulator Suite (`npm run test:rules` -> `24/24` passed, exit `0`) under Scenario L (`tests/security/firestore.rules.test.ts`):
- Rejects creating an `impactRecords` doc pointing at **another organisation's passport** (`PERMISSION_DENIED`).
- Rejects pairing a user's **valid own resource** with **another tenant's passport** (`PERMISSION_DENIED`).
- Rejects pairing an **owned valid passport** with a **mismatched `resourceId`** (`PERMISSION_DENIED`).
- Rejects **forged/non-existent/malformed `organisationId`** values (`PERMISSION_DENIED`).
- Rejects post-creation attempts to mutate `resourceId`, `passportId`, or `organisationId`, or append `reviewHistory` with a forged `reviewerUid` (`PERMISSION_DENIED`).
- Allows independent platform admin (`super-admin`) approval with valid rationale (`>= 5` trimmed chars), `evidenceReference >= 3`, positive `verifiedWeightGrams`, and valid trailing `reviewHistory` entry (`assertSucceeds`).

---

## 4. Status

- **`C-6` (`F03-7`) & `C-3` (`F03-4`):** **`CLOSED (Local Verified)`** — backward-compatible with `2feb021` clients under Stage A Expand Rules and Stage D Contract Rules.
