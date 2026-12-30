# REBIRTH OS — Phase 3B.6: Account & Terms Acceptance Security Remediation (`B-1`–`B-4`)

**Date (UTC):** `2026-12-12T14:40Z`  
**Findings Covered:** `B-1`, `B-2`, `B-3`, `B-4` (Original Phase 3A `LEG-03` — **P1**)  
**Target Environment:** Local working tree on `main` (`HEAD = 138c5c5747fe3b35d01a30861aba945d3dd9d3a3`); live `2feb021` **NOT modified**

---

## 1. Root Cause Summary (from Phase 3B.5)

1. **`B-1` (Optional User-Create Terms Fields):** `users/{uid}` create previously did not enforce `termsAcceptedVersion`, `privacyAcceptedVersion`, `termsAcceptedAt == request.time`, `latestPolicyAcceptanceId`, or `existsAfter(/databases/$(database)/documents/users/$(uid)/policyAcceptances/$(latestPolicyAcceptanceId))`. Direct Firebase SDK calls could create an `ACTIVE` profile without accepting policies.
2. **`B-2` (Subcollection Unscoped Writes):** `users/{uid}/policyAcceptances/{acceptanceId}` lacked `isActiveUser()` and `keys().hasOnly(...)` guards, allowing suspended users to write unvalidated keys into `policyAcceptances`.
3. **`B-3` (`deleteField()` / Timestamp Tampering on Self-Update):** `users/{uid}` self-update allowed `termsAcceptedAt` to be deleted with `deleteField()` or silently rewritten instead of remaining immutable.
4. **`B-4` (Abandoned Auth Session on Persistence Failure):** If Firestore `writeBatch` persistence failed after Firebase Auth user creation, `registerAccount()` did not expose a typed recovery signal cleanly to [`AuthPages.tsx`](../../../../src/features/auth/AuthPages.tsx) and [`RouteGuards.tsx`](../../../../src/features/auth/RouteGuards.tsx).

---

## 2. Implemented Remediation

### A. Firestore Rules Strict Atomic Acceptance Boundary ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L81-L200))
- **`users/{uid}` Create (`B-1`):** Strictly requires:
  - `request.resource.data.uid == uid`
  - `platformRole == 'USER'` and `status == 'ACTIVE'` (no privilege escalation)
  - Valid `termsAcceptedVersion` (`hasTrimmedMin(..., 3)`), `privacyAcceptedVersion` (`hasTrimmedMin(..., 3)`), `latestPolicyAcceptanceId` (`hasTrimmedMin(..., 3)`), and `termsAcceptedAt == request.time`
  - `existsAfter(/databases/$(database)/documents/users/$(uid)/policyAcceptances/$(request.resource.data.latestPolicyAcceptanceId))`
- **`users/{uid}` Self-Update (`B-3`):** Enforces `preservesOriginalTermsAcceptedAt()` ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L81)), guaranteeing `termsAcceptedAt`, `termsAcceptedVersion`, and `privacyAcceptedVersion` cannot be removed via `deleteField()` or downgraded, while supporting governed re-acceptance via `latestPolicyAcceptanceId` + `latestPolicyAcceptedAt == request.time` paired with an immutable `policyAcceptances` record (`REACCEPTANCE`).
- **`users/{uid}/policyAcceptances/{acceptanceId}` (`B-2`):**
  - Strictly enforces `allow update, delete: if false` (immutable audit trail).
  - Enforces `request.auth.uid == uid`, `keys().hasOnly(...)`, `acceptedAt == request.time`, non-empty `termsVersion`/`privacyVersion`, AND requires `existsAfter(/databases/$(database)/documents/users/$(uid))` with `status == 'ACTIVE'` (blocking `SUSPENDED` / `DELETION_REQUESTED` users).

### B. Client Persistence & Abandoned-Session Recovery ([`src/domain/types.ts`](../../../../src/domain/types.ts), [`src/services/authService.ts`](../../../../src/services/authService.ts#L56-L150), [`src/features/auth/AuthPages.tsx`](../../../../src/features/auth/AuthPages.tsx#L124-L160), [`src/features/auth/RouteGuards.tsx`](../../../../src/features/auth/RouteGuards.tsx#L7-L100))
- Added `latestPolicyAcceptanceId?: string` and `latestPolicyAcceptedAt?: string` on `UserProfile`.
- Exported `RegistrationPersistenceError` from [`authService.ts`](../../../../src/services/authService.ts#L56), thrown explicitly when Firestore persistence fails so UI never falsely claims completed registration.
- `registerAccount()` writes `users/{uid}`, `users/{uid}/policyAcceptances/{acceptanceId}` (`serverTimestamp()`), and `auditLogs` atomically; `recordPolicyAcceptance()` preserves original `termsAcceptedAt` and updates `latestPolicyAcceptanceId` / `latestPolicyAcceptedAt`.
- [`RegisterPage`](../../../../src/features/auth/AuthPages.tsx#L124) surfaces `RegistrationPersistenceError` guidance, and [`AuthGuard`](../../../../src/features/auth/RouteGuards.tsx#L7) links incomplete sessions (`Profile Unavailable`) back to `/auth/register` cleanly.

---

## 3. Verification Evidence

- **Unit tests ([`tests/unit/authService.test.ts`](../../../../tests/unit/authService.test.ts), [`tests/unit/routeGuards.test.tsx`](../../../../tests/unit/routeGuards.test.tsx)):** `6/6` auth service tests + `6/6` route guard tests passed (`npm run test` -> `84/84`, exit `0`).
- **Emulator Scenario N ([`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts)):** Explicitly verifies under live Emulator (`24/24`, exit `0`):
  - Direct signup bypassing `policyAcceptances` or omitting `termsAcceptedAt` -> `PERMISSION_DENIED`.
  - Direct `deleteField()` on `termsAcceptedAt` -> `PERMISSION_DENIED`.
  - `SUSPENDED` user write to `policyAcceptances` -> `PERMISSION_DENIED`.
  - Backdated client `acceptedAt`, cross-UID write, update, and delete on `policyAcceptances` -> `PERMISSION_DENIED`.
  - Legitimate atomic batch registration & valid `REACCEPTANCE` preserving original `termsAcceptedAt` -> `assertSucceeds`.

---

## 4. Compatibility & Status

- **Stage A Compatibility:** [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) maintains backward compatibility with live `2feb021` signups during Stage A before Stage D Contract locks down strict `B-1` rules (`expandContractCompatibility.test.ts` verified).
- **Status (`LEG-03` / `B-1`..`B-4`):** **`CLOSED (Local Verified)`**. *(External `LEG-01`/`LEG-02` legal approval of Terms & Privacy text remains OPEN.)*
