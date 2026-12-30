# REBIRTH OS — Phase 3B.8: Independently Verified Passport Immutability (`ADV-5`)

**Date (UTC):** `2026-12-12T18:30Z`  
**Finding Covered:** `ADV-5` (Residual `F04-5` gap — **P1/P2**)  
**Target Environment:** Local branch `main` (`HEAD = 138c5c5747fe3b35d01a30861aba945d3dd9d3a3`), live `2feb021` untouched

---

## 1. Root Cause Reproduced in Phase 3B.7
While [`firebase/firestore.rules`](../../../../firebase/firestore.rules) locked parent `passports/{passportId}` updates once `verificationLevel == 'INDEPENDENTLY_VERIFIED'`, three adjacent Rules paths remained open to non-admin owners/org members:
1. Appending private custody events under `passports/{passportId}/events/{eventId}` (`P5 -> ALLOWED`).
2. Writing or rewriting `publicPassports/{passportNumber}` and appending `publicPassports/{passportNumber}/events/{eventId}` (`P5 -> ALLOWED`).
3. Deleting public custody events or deleting `publicPassports/{passportNumber}` while keeping private `INDEPENDENTLY_VERIFIED` records inconsistent (`P9 -> ALLOWED`).

---

## 2. Implemented Mutation Policy & Remediation

### Exact Mutation Policy for `INDEPENDENTLY_VERIFIED` Passports
- Once `verificationLevel == 'INDEPENDENTLY_VERIFIED'`, **ordinary owners, partners, and org members are blocked** from:
  - Updating the parent passport (`publicVisibility`, status, custodian, metadata).
  - Appending private custody events (`passports/{passportId}/events/{eventId}`).
  - Creating, updating, or deleting `publicPassports/{passportNumber}` and `publicPassports/{passportNumber}/events/{eventId}`.
- **Permitted Administrative Operations:** Platform admins (`isPlatformAdmin()`) can still perform documented atomic correction transactions (updating parent passport, appending `INDEPENDENTLY_VERIFIED` private/public correction events, and updating public projection synchronously inside `runTransaction`), while still bound by lifecycle-transition and ownership-immutability constraints (`C-2`).

### Rules Implementation ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L98-L580) & [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand))
- Added `isNotIndependentlyVerified(passportId)` helper (`L98`).
- `passports/{passportId}/events/{eventId}` `allow create` (`L420`): non-admin writes require `isNotIndependentlyVerified(passportId)`.
- `publicPassports/{passportNumber}` `allow create, update` (`L454`): non-admin writes require `isNotIndependentlyVerified(request.resource.data.passportId)`.
- `publicPassports/{passportNumber}` `allow delete` (`L495`): non-admin deletes require `verificationLevel != 'INDEPENDENTLY_VERIFIED'` AND `getAfter(passports/{pid}).data.publicVisibility == 'PRIVATE'`.
- `publicPassports/{passportNumber}/events/{eventId}` `allow create` & `allow delete` (`L526`): non-admin creates require `isNotIndependentlyVerified(...)`; non-admin deletes require `verificationLevel != 'INDEPENDENTLY_VERIFIED'` AND `!existsAfter(publicPassports/{passportNumber})` (blocking selective public-history tampering even before verification).

---

## 3. Emulator Verification Evidence

Verified inside [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts) Scenario K (`npm run test:rules` -> `25/25` passed, Exit `0`):
- Owner (`orgA-admin`) attempting to append private event onto `INDEPENDENTLY_VERIFIED` `pass-a` -> `PERMISSION_DENIED`.
- Owner attempting atomic private + public custody event transaction onto `pass-a` / `REB-NG-2026-000001` -> `PERMISSION_DENIED` (zero partial writes).
- Owner attempting `deleteDoc` on existing public custody event `ev-1` -> `PERMISSION_DENIED`.
- Owner attempting `deleteDoc` or overwrite `setDoc` on `publicPassports/REB-NG-2026-000001` -> `PERMISSION_DENIED`.
- Unauthorized outside org (`orgB-admin`) attempting mutation -> `PERMISSION_DENIED`.
- Platform admin (`plat-admin`) performing atomic documented correction (`ASSESSED -> LISTED` across private + public projections) -> `assertSucceeds`.

**Status:** **`FIXED LOCALLY`** (pending independent verification prior to deployment).
