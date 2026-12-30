# REBIRTH OS — Phase 3B.5: Terms Acceptance & Registration Integrity Security Audit (Audit B)

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Inspected Files:** [`src/config/policies.ts`](../../../../src/config/policies.ts), [`src/domain/types.ts`](../../../../src/domain/types.ts), [`src/services/authService.ts`](../../../../src/services/authService.ts), [`src/features/auth/AuthPages.tsx`](../../../../src/features/auth/AuthPages.tsx), [`firebase/firestore.rules`](../../../../firebase/firestore.rules), [`tests/unit/authService.test.ts`](../../../../tests/unit/authService.test.ts), [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts) (Scenario N).  
**Verdict:** **`PARTIALLY VERIFIED`** — Service-layer `registerAccount()` path is sound for happy-path signups, **but** direct SDK rules allow bypasses (`B-1`, `B-2`, `B-3`) and UI error/retry handling has edge-case defects (`B-4`).

---

## 1. Control Verification

| Requirement | Result | Evidence |
| :--- | :---: | :--- |
| Explicit terms & privacy versions defined | **PASS** | `src/config/policies.ts` L1–2 exports `CURRENT_TERMS_VERSION` & `CURRENT_PRIVACY_VERSION` (`'2026-12-12-draft-v1'`). |
| User sees applicable versions before accepting | **PASS** | `src/features/auth/AuthPages.tsx` L208–215 renders `Terms of Service (v{CURRENT_TERMS_VERSION})` and `Privacy Policy (v{CURRENT_PRIVACY_VERSION})`. |
| Registration cannot succeed locally without acceptance | **PASS** | `registerAccountSchema` (`src/validation/schemas.ts` L26–28) + `registerAccount()` L52–54 fail prior to Auth call if `acceptedTerms !== true`. |
| Acceptance bound to authenticated UID | **PASS** | `firestore.rules` L117–118 (`users/{uid}`) & L158–159 (`policyAcceptances`) require `request.auth.uid == uid && request.resource.data.uid == uid`. |
| Server-derived timestamp (`request.time`) enforced | **PASS** | `authService.ts` L68 uses `serverTimestamp()`; `firestore.rules` L121 & L167 validate `== request.time` (`Scenario N` confirms client ISO string spoof fails in Emulator). |
| Acceptance subcollection immutable to users | **PASS** | `firestore.rules` L168 sets `allow update, delete: if false;` on `policyAcceptances/{acceptanceId}` (verified in `Scenario N`). |
| `ACCOUNT_REGISTERED` audit batch compatibility | **PASS** | `firestore.rules` L754–768 authorizes atomic batch audit log via `existsAfter(/databases/$(database)/documents/users/$(request.auth.uid))` + `status == 'ACTIVE'`; verified in `Scenario N`. |

---

## 2. Adversarial Security Findings (`B-1` – `B-4`)

### Finding `B-1` (`P1` — Critical Rules Bypass): Optional Acceptance on `users/{uid}` Create
- **Evidence:** [`firebase/firestore.rules` L116–123](../../../../firebase/firestore.rules#L116-L123):
  ```
  && (!('termsAcceptedAt' in request.resource.data) || request.resource.data.termsAcceptedAt == request.time)
  && (!('termsAcceptedVersion' in request.resource.data) || ...)
  && (!('privacyAcceptedVersion' in request.resource.data) || ...)
  ```
- **Attack Scenario:** Because all three checks are gated with `!('<field>' in request.resource.data)`, an authenticated user invoking the Firestore SDK directly after `createUserWithEmailAndPassword` can create an **`ACTIVE`** `users/{uid}` profile **without** `termsAcceptedAt`, `termsAcceptedVersion`, `privacyAcceptedVersion`, and **without** any `users/{uid}/policyAcceptances/{id}` document (`existsAfter` check is absent).
- **Result:** A user **can** end up with a fully usable, active Firestore account whose required policy acceptance was never persisted. *(Likely kept optional to avoid failing legacy rules fixtures, which left a direct-SDK bypass open.)*

### Finding `B-2` (`P2`): Unconstrained `policyAcceptances` Prerequisites & Version Format
- **Evidence:** [`firebase/firestore.rules` L157–167](../../../../firebase/firestore.rules#L157-L167).
- **Defect:**
  1. Uses `isSignedIn()` instead of `isActiveUser()` (or `existsAfter(users/{uid})`), allowing a `SUSPENDED` / `DELETION_REQUESTED` user or a user with **no `users/{uid}` profile** to insert `policyAcceptances` records.
  2. Accepts any `3..64`-char string (`"abc"`) rather than enforcing active or structured version patterns.

### Finding `B-3` (`P1` — Integrity Bypass): User Update Can Delete `termsAcceptedAt` or Desync Version Fields
- **Evidence:** [`firebase/firestore.rules` L137–150](../../../../firebase/firestore.rules#L137-L150):
  ```
  && (
    !('termsAcceptedAt' in request.resource.data)
    || ('termsAcceptedAt' in resource.data && request.resource.data.termsAcceptedAt == resource.data.termsAcceptedAt)
    || request.resource.data.termsAcceptedAt == request.time
  )
  ```
- **Attack Scenarios:**
  1. Because `!('termsAcceptedAt' in request.resource.data)` comes first with `||`, a user calling `updateDoc(doc(db, 'users', uid), { termsAcceptedAt: deleteField() })` **can delete** their persisted `termsAcceptedAt` field from their profile! (The same `!('termsAcceptedAt' in request.resource.data)` flaw affects `isSuperAdmin()` / `isPlatformAdmin()` branches at L128 and L134.)
  2. An authenticated user can overwrite `termsAcceptedVersion` and `privacyAcceptedVersion` on `users/{uid}` to arbitrary strings without creating a corresponding `policyAcceptances` record, AND when `termsAcceptedAt` was already set (e.g., for legacy backfill), `request.resource.data.termsAcceptedAt == request.time` is still permitted only if absent from `resource.data`, whereas subsequent `recordPolicyAcceptance()` calls (`authService.ts` L148) update `termsAcceptedAt: serverTimestamp()` — wait: **REAL BUG SPOTTED ON L147–148 OF `firestore.rules` + `authService.ts` L148!!**
  - Inspect carefully: `authService.ts` L145–150 (`recordPolicyAcceptance`):
    `batch.update(doc(db, 'users', uid), { termsAcceptedVersion, privacyAcceptedVersion, termsAcceptedAt: acceptedServerTs, updatedAt: now })`
  - Inspect `firestore.rules` L146–149:
    - If `resource.data` **already has** `termsAcceptedAt` (from initial registration!), AND `recordPolicyAcceptance()` sends `termsAcceptedAt: serverTimestamp()`, then:
      - `!('termsAcceptedAt' in request.resource.data)` is **false**;
      - `request.resource.data.termsAcceptedAt == resource.data.termsAcceptedAt` is **false** (new `request.time` != original registration timestamp);
      - **ONLY** `request.resource.data.termsAcceptedAt == request.time` makes it **true** — which means L147's immutability intention is defeated anyway (allowing timestamp overwrite on any profile edit!) OR if tightened to preserve original timestamp, `recordPolicyAcceptance()`'s `batch.update` would fail! Cleanest design would keep `termsAcceptedAt` on `users/{uid}` immutable (`firstAcceptedAt`) or move latest acceptance timestamp tracking onto `latestPolicyAcceptedAt`.

### Finding `B-4` (`P2`): Partial-Signup Auth Orphan & Masked Error UX
- **Evidence:** [`src/services/authService.ts` L60–65, L115](../../../../src/services/authService.ts#L60-L65) and [`src/features/auth/AuthPages.tsx` L145](../../../../src/features/auth/AuthPages.tsx#L145).
- **Defect:**
  1. `registerAccount()` executes `createUserWithEmailAndPassword` **before** committing the Firestore batch. If `batch.commit()` fails (network drop or App Check rejection) and the user closes the tab, their Firebase Auth account remains active with **zero Firestore profile or policy acceptance record**. While retrying in the *same session* (`auth.currentUser` matches email) succeeds cleanly, signing out or returning later hits `auth/email-already-in-use` with no recovery path to finish profile/acceptance persistence.
  2. `RegisterPage` (`AuthPages.tsx` L145) passes Firestore errors through `sanitizeAuthError(err)`, displaying `"Authentication request could not be completed. Please try again."` instead of clarifying that profile/terms persistence failed.

---

## 3. Adversarial Scenario Matrix

| Adversarial Scenario | Outcome | Verified By |
| :--- | :---: | :--- |
| Register without `acceptedTerms: true` (`authService`) | **Denied** pre-Auth | **Mocked unit test** (`tests/unit/authService.test.ts` L74–87) |
| Submit another UID on `policyAcceptances` create | **Denied** (`PERMISSION_DENIED`) | **Firestore Emulator** (`Scenario N`) |
| Backdate `policyAcceptances.acceptedAt` (`NOW` string) | **Denied** (`PERMISSION_DENIED`) | **Firestore Emulator** (`Scenario N`) |
| Modify existing `policyAcceptances` record | **Denied** (`allow update: false`) | **Firestore Emulator** (`Scenario N`) |
| Delete existing `policyAcceptances` record | **Denied** (`allow delete: false`) | **Firestore Emulator** (`Scenario N`) |
| Change policy version after registration (`recordPolicyAcceptance`) | **Allowed** via `writeBatch`; **Weakness:** no Rules guard forcing matching `policyAcceptances` doc | **Mocked unit test** (`authService.test.ts` L159–184); *Rules invariant untested in Emulator* |
| Create `policyAcceptances` without `users/{uid}` profile | **PERMITTED BY RULES** (`B-2`) | **Static Rules Audit** (`L157`); *Untested in Emulator* |
| Direct SDK `users/{uid}` create bypassing acceptance (`acceptedTerms` omitted) | **PERMITTED BY RULES** (`B-1`) | **Static Rules Audit** (`L121–123`); *Untested in Emulator* |
| Delete `termsAcceptedAt` via `deleteField()` on `users/{uid}` update | **PERMITTED BY RULES** (`B-3`) | **Static Rules Audit** (`L146`); *Untested in Emulator* |
