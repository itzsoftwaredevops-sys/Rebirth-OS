# REBIRTH OS — Phase 3B.8: Terms Acceptance Integrity & Recovery UX (`ADV-1`–`ADV-3`, `B-4`)

**Date (UTC):** `2026-12-12T18:30Z`  
**Findings Covered:** `ADV-1` (**P1/P2**), `ADV-2` (**P2**), `ADV-3` (**P3**), and `B-4` Recovery UX (**P3**)  
**Linked Canonical Finding:** `LEG-03`

---

## 1. Root Causes & Rules Hardening ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L81-L225))

| ID | Vulnerability Closed | Phase 3B.8 Rules Fix |
| :---: | :--- | :--- |
| **`ADV-1`** | Legacy `2feb021` user lacking `termsAcceptedAt` could write a backdated client timestamp (`1999-01-01`) via ordinary self-update. | `preservesOriginalTermsAcceptedAt()` (`L81`) now requires `!('termsAcceptedAt' in request.resource.data)` whenever `resource.data` lacked `termsAcceptedAt`, preventing synthetic historical acceptance timestamps. Legacy accounts accept current policies through an atomic server-timestamped `REACCEPTANCE` batch (`latestPolicyAcceptanceId`, `latestPolicyAcceptedAt == request.time`). |
| **`ADV-2`** | Active user could replay a previously created `REACCEPTANCE` doc ID with a fresh `latestPolicyAcceptedAt`. | `users/{uid}` `allow update` `REACCEPTANCE` branch now enforces `!exists(/databases/$(database)/documents/users/$(uid)/policyAcceptances/$(request.resource.data.latestPolicyAcceptanceId))` AND `getAfter(...).data.acceptedAt == request.time`, plus `size() <= 64` bounds on policy versions. |
| **`ADV-3`** | Already-registered active user could write spurious `source: 'REGISTRATION'` records into `policyAcceptances` post-signup. | `policyAcceptances/{acceptanceId}` `allow create` (`L208`) now separates `REGISTRATION` (requires `!exists(users/{uid}) && existsAfter(users/{uid})` and `latestPolicyAcceptanceId == acceptanceId`) from `REACCEPTANCE` (requires `exists(users/{uid})` with `status == 'ACTIVE'`, `latestPolicyAcceptanceId == acceptanceId`, and `latestPolicyAcceptedAt == request.time`). |

*(Mirrored identically across Stage A Expand [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand), keeping only legacy `2feb021` signup compatibility at `users/{uid}` create during Stage A transition.)*

---

## 2. Passwordless Orphan-Session Recovery UX (`B-4`)

- [`src/validation/schemas.ts`](../../../../src/validation/schemas.ts): Exported `completeIncompleteRegistrationSchema = registerAccountSchema.omit({ password: true })`.
- [`src/services/authService.ts`](../../../../src/services/authService.ts): Updated `registerAccount()` to accept `RegisterAccountInput | CompleteIncompleteRegistrationInput`, reusing `auth.currentUser` passwordlessly when `email` matches while strictly requiring an 8+ char password for fresh signups and throwing `RegistrationPersistenceError` on batch failure.
- [`src/features/auth/AuthPages.tsx`](../../../../src/features/auth/AuthPages.tsx): When `incompleteSession` (`Boolean(firebaseUser && !profile)`) is active, [`RegisterPage`](../../../../src/features/auth/AuthPages.tsx) renders a dedicated completion view with locked read-only email, no password input, **"Complete registration & accept policies"**, and **"Sign out & use a different account"**.

---

## 3. Verification Evidence

- **Emulator Scenario N ([`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts)):** Explicitly proves:
  - Legacy `2feb021` user backdating `termsAcceptedAt` -> `PERMISSION_DENIED`.
  - Legacy `2feb021` user accepting current policies via atomic `REACCEPTANCE` batch -> `assertSucceeds`.
  - Replaying existing `acc-re-2` doc -> `PERMISSION_DENIED`.
  - Mismatched `latestPolicyAcceptedAt` vs `acceptedAt`, mismatched policy versions, extra post-registration `REGISTRATION` docs, cross-UID writes, suspended users, `deleteField()`, and `policyAcceptances` updates/deletes -> ALL `PERMISSION_DENIED`.
- **Unit suite ([`tests/unit/authService.test.ts`](../../../../tests/unit/authService.test.ts)):** `6/6` tests passed verifying passwordless orphan retry without duplicate `createUserWithEmailAndPassword` calls.

**Status:** **`FIXED LOCALLY`** (pending independent verification prior to deployment).
