# REBIRTH OS — Phase 3B.7: Passport Ownership & Cross-Tenant Impact Security Audit

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Findings Audited:** `C-4` / `F03-5`, `F04-5`, `C-6` / `F03-7`, `C-3` / `F03-4`, plus empirical Emulator & domain probes (`ADV-4`, `ADV-5`, `ADV-7a`, `ADV-7b`, `DOM_P6`, `DOM_P7`, `DOM_P7b`)

---

## 1. Audit A — Passport Ownership & 1:1 Uniqueness (`C-4` / `F03-5`)

### Verified Core Controls
- **Organisation-Member Issuance Without Ownership Forgery:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L298-L353) binds both `resourcePassportLocks/{resourceId}` and `passports/{passportId}` creates to `get(/databases/$(database)/documents/resources/$(resourceId)).data` (`ownerUid` and `organisationId` must match the backing resource) and authorizes `canWriteOwnerOrOrg(res.ownerUid, res.organisationId)` (resource owner OR active non-AUDITOR org member).
- **1:1 Atomic Lock Under Multi-Client Contention:** Both lock and passport create rules cross-check `existsAfter()` / `getAfter()` (`passportId`, `resourceId`, `passportNumber`) and `!exists(resourcePassportLocks/$(resourceId))`. Scenario K in [`firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts#L1393-L1475) confirms concurrent `runTransaction` contention between `orgA-admin` and `partner-user` produces **exactly 1 fulfilled and 1 rejected**, and cross-org issuance is denied.
- **Conflict UI Recovery ([`ResourceDetailPage.tsx`](../../../../src/features/resources/ResourceDetailPage.tsx#L41-L71)):** Queries `getPassportLockForResource(resourceId)`, displays **Open Digital Rebirth Passport (...)** when locked, invalidates cache on error, and surfaces `PassportConflictError` via `AlertBanner`.

### Residual Security & Migration Defects Found
1. **`ADV-4` (P2) — Initial Passport Status Unconstrained at Create:**
   - [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L340-L352) constrains `verificationLevel == 'RECORDED'` on `passports` create, but omits checks on `currentStatus` and `finalOutcome`.
   - **Emulator Proof (`P4_new_passport_directly_RECOVERED` -> `ALLOWED`):** An authenticated user created a brand-new passport directly at `currentStatus: 'RECOVERED'` with `finalOutcome: 'RECYCLED'`, bypassing all intermediate custody lifecycle states.
2. **`ADV-5` (P1/P2 — Incomplete `F04-5` Lock) — Event Append & Public Event Delete on `INDEPENDENTLY_VERIFIED` Passports:**
   - [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L366) blocks non-admin updates on `passports/{passportId}` when `resource.data.verificationLevel == 'INDEPENDENTLY_VERIFIED'`.
   - **Emulator Proof (`P5_append_event_to_INDEPENDENTLY_VERIFIED_passport` -> `ALLOWED` & `P9_owner_delete_public_event_on_verified_passport` -> `ALLOWED`):** An ordinary owner was able to `writeBatch` append both `passports/p-verified/events/ev-bypass` and `publicPassports/.../events/ev-bypass` without mutating the parent passport doc, AND `deleteDoc` public custody events (or the entire `publicPassports/{passportNumber}` doc under `L451-L458`) on an `INDEPENDENTLY_VERIFIED` passport.
3. **`planPassportLockBackfill()` Defects ([`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts#L29-L83)):**
   - **`DOM_P6` (Already-Locked Conflicts & Lock Mismatches Blind):** Because `existingLockResourceIds` is `ReadonlySet<string>` rather than `ReadonlyMap<string, string>` (`resourceId -> passportId`), passing a locked resource with **2 duplicate passports** returns `{ alreadyLocked: ['res-1'], conflicts: 0 }` — missing both existing historical duplicates and wrong-passport locks.
   - **`DOM_P7` (Non-Deterministic Output Order):** Output ordering of `alreadyLocked`, `readyToBackfill`, and `duplicateConflicts` depends on input array traversal order (`['res-b','res-a']` vs `['res-a','res-b']`).
   - **`DOM_P7b` (Missing Malformed-Record Quarantine):** A passport with whitespace `resourceId: "   "` and empty `passportNumber`/`ownerUid`/`createdAt` is placed directly into `readyToBackfill` rather than an explicit quarantine bucket.

---

## 2. Audit B — Cross-Tenant Impact Records & Audit Trail (`C-6` / `F03-7`, `C-3` / `F03-4`)

### Verified Core Controls
- **Create Tenant & Reference Binding ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L628-L668)):** Verifies `passport.resourceId == resourceId`, `passport.organisationId == organisationId`, `resource.organisationId == organisationId`, and `canWriteOwnerOrOrg(passport.ownerUid, passport.organisationId)`. Scenario L proves cross-tenant passport attachment, valid resource + wrong passport, valid passport + wrong resource, and forged `organisationId` all fail cleanly.
- **Update Self-Approval & Trailing History Check ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L671-L707)):** Locks `actorUid`, `resourceId`, `passportId`, `organisationId`, and `createdAt`; blocks self-approval (`request.auth.uid != resource.data.actorUid`); checks trailing `reviewHistory[size - 1]` (`reviewerUid == request.auth.uid`, `decision == reviewStatus`, `rationale == reviewRationale`, `reviewedAt is string`).

### Residual Direct-SDK Gaps Found
1. **`ADV-7a` (P2) — Admin Can Clear `evidenceReference` While Approving:**
   - [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L702) checks `hasTrimmedMin(resource.data.evidenceReference, 3)` on the **pre-update** document while leaving `request.resource.data.evidenceReference` mutable and unchecked.
   - **Emulator Proof (`P7a_admin_approve_while_clearing_evidenceReference` -> `ALLOWED`):** A platform admin approved an impact record while simultaneously wiping `evidenceReference: ''` in the same `updateDoc`.
2. **`ADV-7b` (P2) — Admin Can Create Pre-Verified Unweighed Impact Records:**
   - [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L661) includes `isPlatformAdmin() || ...`, bypassing `verifiedWeightGrams == null`? *(Correction: L633 still forces `verifiedWeightGrams == null` and L658 allows omitted/`PENDING_REVIEW`, while L661 allows setting `verificationLevel: 'INDEPENDENTLY_VERIFIED'` at creation!)*
   - **Emulator Proof (`P7b_admin_create_INDEPENDENTLY_VERIFIED_impactRecord_unverified` -> `ALLOWED`):** Admin created an `INDEPENDENTLY_VERIFIED` impact record with `verifiedWeightGrams: null` and `reviewStatus: 'PENDING_REVIEW'`. (Create also omits checking `!('reviewHistory' in request.resource.data) || request.resource.data.reviewHistory.size() == 0`, and `hasAll()` on update L687 is order-insensitive for prior entries.)
