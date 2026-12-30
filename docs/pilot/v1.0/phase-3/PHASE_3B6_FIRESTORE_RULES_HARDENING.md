# REBIRTH OS — Phase 3B.6: Firestore Rules Hardening (`C-1`–`C-6`, `F-1`)

**Date (UTC):** `2026-12-12T14:40Z`  
**Target File:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules)  
**Target Environment:** Local Rules validated in Firebase Firestore Emulator (live `2feb021` Rules untouched)

---

## 1. Closed Direct-SDK Vulnerabilities

| Phase 3B.5 ID | Phase 3A ID | Direct-SDK Defect | Phase 3B.6 Rules Fix ([`firebase/firestore.rules`](../../../../firebase/firestore.rules)) | Emulator Evidence |
| :---: | :---: | :--- | :--- | :--- |
| **`B-1`..`B-3`** | `LEG-03` | Optional `users` create terms; `deleteField()` on `termsAcceptedAt`; `SUSPENDED` subcollection writes. | `preservesOriginalTermsAcceptedAt()` (L81), mandatory `policyAcceptances` `existsAfter()` + `serverTimestamp` (`L121`), `isActiveUser()` + `keys().hasOnly()` (`L186`). | Scenario N (`assertFails` / `assertSucceeds`) |
| **`C-1`** | `F03-3` | Whitespace `"     "` passed `size() >= 5` on partner/impact/dispute reasons. | Added `hasTrimmedMin(val, minLen)` (`L77`, regex rejecting whitespace-only strings) applied to `partners` rejection/suspension, `impactRecords` rationale, and `disputes` resolution. | Scenarios L & M reject `"     "` |
| **`C-2`** | `F03-1` | `isPlatformAdmin()` sat in outer `\|\|` allowing admins to skip lifecycle states or alter immutable keys on `resources`/`passports`. | Scoped platform admin updates on `resources` (`L252`) and `passports` (`L335`) to preserve immutable ownership (`ownerUid`, `organisationId`, `resourceId`, `createdAt`) and valid lifecycle/verification transitions. | Scenario K tests admin skip & immutable mutation denials |
| **`C-3`** | `F03-4` | `impactRecords.reviewHistory` checked count+`hasAll`, not trailing entry map integrity. | Verified appended trailing element `reviewHistory[prev.size()]` has `reviewerUid == request.auth.uid`, valid `decision`, non-empty rationale, and `reviewedAt`. | Scenario L rejects forged `reviewerUid` in `reviewHistory` |
| **`C-4`** | `F03-5` | `passports` create forced `ownerUid == auth.uid` (breaking org-member issuance) and skipped backing `resource` `organisationId` check. | Both `resourcePassportLocks` (`L298`) and `passports` (`L335`) bind `ownerUid` and `organisationId` to backing `resources/{resourceId}` and allow creator OR `isActiveOrgMember(res.organisationId)`. | Scenario K concurrent race + org-member test |
| **`C-5`** | `F03-6` | `publicPassports` parent omitted `currentStatus`/`condition`/`finalOutcome`/`categoryId` parity; public events omitted `timestamp`/`previousEventHash`/`!@` checks. | Parent `publicPassports/{passportNumber}` (`L414`) verifies parity with private `get/getAfter(passports/{pid})`; `events` verify `timestamp`, `previousEventHash`, and `!('@' in location)`. | Scenarios D & K public parity/forged-event rejections |
| **`C-6`** | `F03-7` | `impactRecords` create accepted cross-tenant `passportId`/`resourceId`. | `impactRecords` create (`L628`) requires `passportDoc.resourceId == resourceId`, `organisationId == resourceDoc.organisationId`, and caller ownership or active org membership. | Scenario L cross-tenant & mismatched pair rejections |
| **`F-1`** | `MET-03` | `stakeholderInterviews` omitted `keys().hasOnly()`, `!@`, trimmed `referenceId`, and `recordedByUid == request.auth.uid`. | `stakeholderInterviews` (`L766`) enforces `keys().hasOnly()`, `hasTrimmedMin`, `!@` summary/alias guard, `anonymisedConfirmed == true`, and `recordedByUid == request.auth.uid`. | Scenario M rejects extra fields, `@`, & spoofed `recordedByUid` |

---

## 2. Verification Summary

- `npm run test:rules` (`tests/security/firestore.rules.test.ts` — **21/21 tests**, `tests/security/expandContractCompatibility.test.ts` — **3/3 tests**) exited `0` (`24/24` passing against real Firestore Emulator under Temurin Java `21.0.13.1`).
- Static rules test suite ([`tests/unit/firestoreRulesStatic.test.ts`](../../../../tests/unit/firestoreRulesStatic.test.ts)) `6/6` passed in `npm run test`.
- Zero rule weakening occurred; `INDEPENDENTLY_VERIFIED` lock (`F04-5`), non-self-approval (`MET-01`), and hazardous-damaged listing blocks remain intact.
