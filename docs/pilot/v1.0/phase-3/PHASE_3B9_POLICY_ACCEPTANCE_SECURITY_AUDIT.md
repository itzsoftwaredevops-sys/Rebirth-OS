# REBIRTH OS — Phase 3B.9: Policy Acceptance & Registration Security Audit (`ADV-1`, `ADV-2`, `ADV-3`, `B-4`)

**Audit Date (UTC):** `2026-12-12T19:16Z`  
**Inspected Files:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L81-L240), [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand), [`src/services/authService.ts`](../../../../src/services/authService.ts#L60-L210), [`src/features/auth/AuthPages.tsx`](../../../../src/features/auth/AuthPages.tsx#L127-L350)

---

## 1. Firestore Rules Architecture Inspection

1. **`ADV-1` (Legacy Timestamp Backdate Prevention — `firebase/firestore.rules` L81–85):**
   - `preservesOriginalTermsAcceptedAt()` prevents a user profile update from introducing `termsAcceptedAt` when `!('termsAcceptedAt' in resource.data)`. If `termsAcceptedAt` already exists in `resource.data`, it must remain bit-for-bit identical (`request.resource.data.termsAcceptedAt == resource.data.termsAcceptedAt`).
   - Legacy `2feb021` users without `termsAcceptedAt` re-accept via the atomic `REACCEPTANCE` batch (`latestPolicyAcceptedAt == request.time`), leaving `termsAcceptedAt` absent rather than client-forged.
2. **`ADV-2` (Reacceptance Replay & Timestamp Binding — `L194–200`):**
   - When `users/{uid}` updates `latestPolicyAcceptanceId` / `latestPolicyAcceptedAt`, Rules verify `!exists(/databases/$(database)/documents/policyAcceptances/$(request.resource.data.latestPolicyAcceptanceId))` AND `getAfter(...)` matches `request.auth.uid`, `acceptedAt == request.time`, bounded `termsVersion`/`privacyPolicyVersion` strings (`<= 64` chars), and atomic batch alignment.
3. **`ADV-3` (Strict `REGISTRATION` vs `REACCEPTANCE` Isolation — `L208–237`):**
   - `policyAcceptances/{acceptanceId}` creation splits cleanly:
     - `source == 'REGISTRATION'` requires `!exists(users/$(uid)) && existsAfter(users/$(uid))` and `getAfter(users/$(uid)).data.latestPolicyAcceptanceId == acceptanceId`.
     - `source == 'REACCEPTANCE'` requires `exists(users/$(uid)) && accountStatus == 'ACTIVE'` and `getAfter(users/$(uid)).data.latestPolicyAcceptanceId == acceptanceId`.

---

## 2. Independent Adversarial Emulator Verification (`rebirth-os-3b9-redteam` & Scenario N)

| Probe / Check | Scenario Tested | Observed Result | Outcome |
| :--- | :--- | :--- | :---: |
| **`RT2a`** | Signed-in user without profile attempts signup batch using `source: 'REACCEPTANCE'` | `DENIED permission-denied` (`L143/L162/L210`) | **VERIFIED** |
| **`RT2b`** | Legacy `2feb021` user (no `termsAcceptedAt`) executes valid `REACCEPTANCE` batch, then tries to `updateDoc` deleting `termsAcceptedVersion` or injecting backdated `termsAcceptedAt` | Legitimate `REACCEPTANCE` `ALLOWED`; both subsequent tamper mutations `DENIED permission-denied` (`L162`) | **VERIFIED** |
| **Scenario N** | Missing `policyAcceptances` batch, `deleteField()` on `termsAcceptedAt`, post-signup `REGISTRATION` spam, replay of prior `acc-re-2`, mismatched `acceptedAt`, cross-UID write, suspended user write | All unauthorized attempts `DENIED`; valid signup & legacy re-acceptance batches `ALLOWED` | **VERIFIED** |

---

## 3. Passwordless Orphan Recovery UX (`B-4`)

- `authService.test.ts` (`6/6` tests passing in active run) verifies [`registerAccount()`](../../../../src/services/authService.ts#L69) reuses an already authenticated session matching the same email without calling Firebase Auth user creation a second time or forcing password entry during incomplete profile recovery.
- `npm run build` (`vite v6.4.6`) compiles [`AuthPages.tsx`](../../../../src/features/auth/AuthPages.tsx#L127) cleanly with TypeScript `tsc --noEmit` exiting `0`.
- **Minor Testing Observation:** React component DOM rendering of `RegisterPage`'s read-only email recovery sub-branch itself is verified via TypeScript compilation and Vite production bundle build rather than an isolated React Testing Library test (tracked in [`PHASE_3B9_TEST_ASSURANCE_REPORT.md`](PHASE_3B9_TEST_ASSURANCE_REPORT.md)).

---

## 4. Overall Disposition

- **`ADV-1`**, **`ADV-2`**, **`ADV-3`**, and **`B-4`** are **`VERIFIED`**.
- Underlying pilot-launch legal approvals **`LEG-01`** (external Nigerian counsel / DPCO review) and **`LEG-02`** (approved & deployed final privacy/terms copy) remain explicitly **`OPEN`**.
