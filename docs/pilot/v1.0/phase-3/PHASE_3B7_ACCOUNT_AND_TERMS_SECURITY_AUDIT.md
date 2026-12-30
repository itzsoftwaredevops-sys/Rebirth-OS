# REBIRTH OS — Phase 3B.7: Account Registration & Terms Acceptance Security Audit

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Findings Audited:** `B-1`, `B-2`, `B-3`, `B-4` (Original Phase 3A `LEG-03` — **P1**) + empirical Emulator probes (`ADV-1`, `ADV-2`, `ADV-3`)

---

## 1. Verified Core Controls ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L121-L201), [`src/services/authService.ts`](../../../../src/services/authService.ts))

1. **Mandatory Atomic Signup Acceptance (`B-1`):** `users/{uid}` `allow create` (L125–141) requires `platformRole == 'USER'`, `status == 'ACTIVE'`, `termsAcceptedAt == request.time`, non-whitespace versions (`>= 3` chars), `latestPolicyAcceptanceId`, and `existsAfter()` / `getAfter()` match against `users/{uid}/policyAcceptances/$(latestPolicyAcceptanceId)` with `source == 'REGISTRATION'`. Scenario N confirms direct SDK signup without acceptance fields fails.
2. **Protection Against `deleteField()` on Existing Profiles (`B-3`):** `preservesOriginalTermsAcceptedAt()` (L81–84) rejects removal or alteration of existing `termsAcceptedAt`, and `users/{uid}` update (L153–181) blocks ordinary users from altering `termsAcceptedVersion`/`privacyAcceptedVersion` unless accompanied by a matching `REACCEPTANCE` doc.
3. **Subcollection Schema & Status Isolation (`B-2`):** `policyAcceptances/{acceptanceId}` (L186–201) enforces `keys().hasOnly(['uid', 'termsVersion', 'privacyVersion', 'acceptedAt', 'source'])`, `acceptedAt == request.time`, `existsAfter(users/{uid})` with `status == 'ACTIVE'`, and `allow update, delete: if false`. Suspended and profile-less users are blocked in Scenario N.
4. **Persistence Failure & Session Recovery (`B-4`):** `registerAccount()` (`authService.ts` L56–138) throws `RegistrationPersistenceError` on batch commit failure and reuses `auth.currentUser` if `email` matches on retry; [`AuthGuard`](../../../../src/features/auth/RouteGuards.tsx#L72-L97) presents an explicit recovery link to `/auth/register` (`Profile Unavailable`).

---

## 2. Empirical Adversarial Bypass Findings

| ID | Severity | Reproduced Exploit / Defect | Root Cause Location | Empirical Result |
| :---: | :---: | :--- | :--- | :---: |
| **`ADV-1`** | **P1 / P2** | **Legacy User `termsAcceptedAt` Backdating:** A legacy `2feb021` user whose profile lacks `termsAcceptedAt` can run `updateDoc(users/legacy-u, { displayName: '...', termsAcceptedAt: '1999-01-01T00:00:00Z' })` with an arbitrary backdated string without any `policyAcceptances` write. | [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L81-L84): `preservesOriginalTermsAcceptedAt()` returns `true` whenever `!('termsAcceptedAt' in resource.data)`, without blocking newly introduced client `termsAcceptedAt` on ordinary updates (`termsAcceptedAt` missing from update invariant block L163–168). | **`ALLOWED`** (`P1_legacy_user_backdate_termsAcceptedAt`) |
| **`ADV-2`** | **P2** | **Old `REACCEPTANCE` Document Replay:** An active user can replay an older existing `policyAcceptances` doc (`source: 'REACCEPTANCE'`, `acceptedAt: '2025-01-01...'`) via `updateDoc` to stamp a fresh `latestPolicyAcceptedAt: serverTimestamp()` without writing any new `policyAcceptances` doc. | [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L174-L179): `REACCEPTANCE` branch checks `existsAfter` / `uid` / versions / `source`, but omits `getAfter(...).data.acceptedAt == request.time`. | **`ALLOWED`** (`P2_replay_old_reacceptance_doc`) |
| **`ADV-3`** | **P3** | **Post-Registration `REGISTRATION` Doc Spam:** After registration, an `ACTIVE` user can directly write arbitrary extra `source: 'REGISTRATION'` records into `users/{uid}/policyAcceptances/*` using client SDK. | [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L198): `policyAcceptances` create does not require `!exists(users/{uid})` for `source == 'REGISTRATION'` or bind `existsAfter` back-reference from `users/{uid}.latestPolicyAcceptanceId`. | **`ALLOWED`** (`P3_post_reg_REGISTRATION_acceptance_spam`) |
| **`B-4` UX** | **P3** | **Retry Password Friction on Orphan Recovery:** When an orphaned session clicks **Complete Registration & Accept Terms** in `AuthGuard`, [`RegisterPage`](../../../../src/features/auth/AuthPages.tsx#L135-L200) uses `zodResolver(registerAccountSchema)`, forcing an 8-char password entry (unused during reuse) and creating a duplicate Auth account if the user alters email. | [`AuthPages.tsx`](../../../../src/features/auth/AuthPages.tsx#L130-L142), [`authService.ts`](../../../../src/services/authService.ts#L74-L79). | Code inspection |

---

## 3. Recommended Pre-Stage-D Tightening
1. Block adding or mutating `termsAcceptedAt` outside registration (`!('termsAcceptedAt' in request.resource.data)` when absent in `resource.data`, or `== request.time` only during legacy backfill) -> closes `ADV-1`.
2. Require `getAfter(/databases/$(database)/documents/users/$(uid)/policyAcceptances/$(request.resource.data.latestPolicyAcceptanceId)).data.acceptedAt == request.time` on `REACCEPTANCE` -> closes `ADV-2`.
3. Restrict `source == 'REGISTRATION'` in `policyAcceptances` to `!exists(users/{uid})` + `getAfter(users/{uid}).data.latestPolicyAcceptanceId == acceptanceId` -> closes `ADV-3`.
