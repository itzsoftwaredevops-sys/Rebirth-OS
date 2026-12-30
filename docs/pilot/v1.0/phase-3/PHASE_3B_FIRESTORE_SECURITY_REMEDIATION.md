# REBIRTH OS — Phase 3B: Firestore Rules & Atomic Passport Security Remediation (`F03-1`–`F03-7`, `F04-5`)

**Status:** **CLOSED (Local Rules & Service Verified via Unit & Emulator Tests; Not Yet Deployed)**

## 1. Remediations Implemented (`firebase/firestore.rules` & `src/services/passportService.ts`)

| ID | Remediation Summary | Exact Location |
| :---: | :--- | :--- |
| **F03-1** | Added `isValidLifecycleTransition(fromStatus, toStatus)` matching `RESOURCE_LIFECYCLE_TRANSITIONS` on both `resources/{resourceId}` and `passports/{passportId}` updates. | `firebase/firestore.rules` L77–87, L253, L327 |
| **F03-2** | Added `isValidPartnerTransition()` + `normalizePartnerStatus()` requiring `UNDER_REVIEW` prior to `VERIFIED` and enforcing `!isOrgMember(orgId)` on admin approval. | `firebase/firestore.rules` L89–102, L549–575 |
| **F03-3** | Enforced minimum `5`-character reason/rationale in Rules on `partners` (`REJECTED`/`SUSPENDED`), `impactRecords` (`reviewRationale`), and `disputes` (`RESOLVED`/`DISMISSED`). | `firebase/firestore.rules` L562–566, L622–623, L698–703 |
| **F03-4** | Enforced monotonic array growth on `impactRecords.reviewHistory` using `size() == prev.size() + 1` and `.hasAll(resource.data.reviewHistory)` to block rewriting prior decisions via direct SDK. | `firebase/firestore.rules` L624–633 |
| **F03-5** | Replaced batch issuance in `issuePassportForResource()` with `runTransaction` reading `resourcePassportLocks/{resourceId}` and `resources/{resourceId}`, backed by Rules requiring `!exists(lock)` and `existsAfter(lock)`. | `src/services/passportService.ts` L162–240; `firebase/firestore.rules` L272–317 |
| **F03-6** | Required `existsAfter(/databases/$(database)/documents/passports/.../events/$(eventId))` plus exact match on `verificationLevel`, `eventHash`, and `eventType` on ALL `publicPassports/events` creates. | `firebase/firestore.rules` L430–436 |
| **F03-7** | Added field-bound validation on `resources` creates (`ownershipDeclared == true`, length/int checks, `REGISTERED` status) and `impactRecords` creates (`exists()` passport & resource checks, enum & integer checks). | `firebase/firestore.rules` L223–245, L584–613 |
| **F04-5** | Retained and regression-tested rule blocking non-admin edits on `INDEPENDENTLY_VERIFIED` passports (`Scenario K`). | `firebase/firestore.rules` L328–329 |

## 2. Verification Results
- `tests/unit/firestoreRulesStatic.test.ts`: **6/6 passing**.
- `tests/unit/passportAtomic.test.ts`: **8/8 passing** (including transaction lock conflict `PassportConflictError` and missing resource failure).
- `npm run test:rules`: **20/20 Emulator tests passing** across Scenarios A–N using actual `firebase/firestore.rules`.
