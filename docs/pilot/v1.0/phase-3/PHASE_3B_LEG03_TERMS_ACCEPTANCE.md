# REBIRTH OS — Phase 3B: LEG-03 Auditable Policy & Terms Acceptance Report

**Scope:** Local Engineering Remediation (`LEG-03`)  
**Status:** **CLOSED (Local Verified; Not Yet Deployed)**

## 1. Root Cause Identified in Phase 3A
`RegisterPage` validated an `acceptedTerms` checkbox only in client React/Zod state. `registerAccount()` in `src/services/authService.ts` wrote `users/{uid}` without persisting the accepted policy version or a server-derived timestamp, and did not write an immutable acceptance log bound to the UID.

## 2. Implemented Data Model & Service Changes
- **Version Registry (`src/config/policies.ts`):** Defined canonical version constants `CURRENT_TERMS_VERSION = '2026-12-12-draft-v1'` and `CURRENT_PRIVACY_VERSION = '2026-12-12-draft-v1'`.
- **Schema Extension (`src/domain/types.ts`):** Added `termsAcceptedVersion?: string`, `privacyAcceptedVersion?: string`, `termsAcceptedAt?: unknown` on `UserProfile` plus `PolicyAcceptanceRecord`.
- **Atomic Registration & Re-Acceptance (`src/services/authService.ts`):**
  - `registerAccount()` explicitly validates `input.acceptedTerms === true` before touching Firebase Auth, supports clean retry when `auth.currentUser` matches the registering email after a failed Firestore write, and commits three documents inside a single `writeBatch`:
    1. `users/{uid}` with `platformRole: 'USER'`, `status: 'ACTIVE'`, `termsAcceptedVersion`, `privacyAcceptedVersion`, and `termsAcceptedAt: serverTimestamp()`.
    2. Immutable subcollection record `users/{uid}/policyAcceptances/{id}` (`uid`, `termsVersion`, `privacyVersion`, `acceptedAt: serverTimestamp()`, `source: 'REGISTRATION'`).
    3. Audit entry `auditLogs/{id}` (`action: 'ACCOUNT_REGISTERED'`).
  - `recordPolicyAcceptance()` updates user version fields and appends an immutable `REACCEPTANCE` subcollection record + `POLICY_REACCEPTED` audit log atomically.
- **UI Transparency (`src/features/auth/AuthPages.tsx`):** `RegisterPage` displays the exact active policy version IDs alongside links to `/terms` and `/privacy`.

## 3. Firestore Rules Enforcement (`firebase/firestore.rules`)
- `users/{uid}` `allow create` restricts `platformRole == 'USER'`, `status == 'ACTIVE'`, string policy versions, and `request.resource.data.termsAcceptedAt == request.time`.
- `users/{uid}` `allow update` prevents ordinary/admin tampering with previously recorded `termsAcceptedAt` (preserving original timestamp or requiring `request.time` on initial acceptance).
- `users/{uid}/policyAcceptances/{acceptanceId}` enforces `request.auth.uid == uid`, `request.resource.data.uid == uid`, `acceptedAt == request.time`, valid `source`, and `allow update, delete: if false`.
- `auditLogs/{logId}` `allow create` validates atomic `ACCOUNT_REGISTERED` creation via `existsAfter(/databases/$(database)/documents/users/$(request.auth.uid))` without opening self-registration abuse.

## 4. Verification Evidence
- **Unit (`tests/unit/authService.test.ts` — 6/6 passing):** Missing acceptance rejection, atomic batch with `serverTimestamp()`, failed commit propagation & retry, and `recordPolicyAcceptance` version validation.
- **Firestore Emulator (`tests/security/firestore.rules.test.ts` Scenario N):** Verified atomic signup batch succeeds, spoofed client timestamp fails, cross-UID acceptance fails, unauthenticated create fails, `update`/`delete` on `policyAcceptances` fails, and `platformRole: 'SUPER_ADMIN'` fails.
