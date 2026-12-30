# REBIRTH OS — Phase 3B.9: Verified Passport Immutability Audit (`ADV-5`)

**Audit Date (UTC):** `2026-12-12T19:16Z`  
**Target Control:** Protection of `INDEPENDENTLY_VERIFIED` Digital Rebirth Passports across parent documents, custody events, public projections, and nested public events  
**Inspected Implementation:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L98-L585), [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand), [`src/services/passportService.ts`](../../../../src/services/passportService.ts), [`src/services/adminService.ts`](../../../../src/services/adminService.ts#L218)

---

## 1. Firestore Rules Architecture Inspection

- `isNotIndependentlyVerified(passportId)` (`firebase/firestore.rules` L98–102) evaluates:
  ```
  get(/databases/$(database)/documents/passports/$(passportId)).data.verificationLevel != 'INDEPENDENTLY_VERIFIED'
  ```
- Subcollection & Projection Paths Enforced:
  1. `passports/{passportId}/events/{eventId}` (`L433–455`): `allow create` requires `isPlatformAdmin() || isNotIndependentlyVerified(passportId)`; `allow update, delete` require `isPlatformAdmin()` (always immutable to non-admins at `L449`).
  2. `publicPassports/{passportNumber}` (`L458–525`): non-admin `allow create`, `allow update`, and `allow delete` (`L465–525`) are gated by `isNotIndependentlyVerified(...)` so owners/org-members cannot rewrite, overwrite, delete, or recreate a public projection once verified.
  3. `publicPassports/{passportNumber}/events/{eventId}` (`L527–585`): non-admin `allow create` and `allow delete` require `isNotIndependentlyVerified(passportId)`; `allow update: if isPlatformAdmin()` (`L572–573`). Even on non-verified `PUBLIC` passports, ordinary owners cannot selectively delete published custody events.
  4. **Stage A Expand Parity:** Identical `ADV-5` protections are present in [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand).

---

## 2. Independent Adversarial Emulator Verification (`rebirth-os-3b9-redteam`)

| Probe ID | Attack Vector (Direct Firestore SDK) | Observed Result | Outcome |
| :--- | :--- | :--- | :---: |
| **`RT1a`** | Owner attempts `updateDoc` on existing `passports/{id}/events/{ev}` of an `INDEPENDENTLY_VERIFIED` passport | `DENIED permission-denied` (`false for 'update' @ L449`) | **VERIFIED** |
| **`RT1b`** | Owner attempts `deleteDoc` on existing `passports/{id}/events/{ev}` of an `INDEPENDENTLY_VERIFIED` passport | `DENIED permission-denied` (`false for 'delete' @ L449`) | **VERIFIED** |
| **`RT1c`** | Owner attempts `updateDoc` on nested `publicPassports/{num}/events/{ev}` of an `INDEPENDENTLY_VERIFIED` passport | `DENIED permission-denied` (`false for 'update' @ L572`) | **VERIFIED** |
| **`RT5`** | Owner attempts selective `deleteDoc` on `publicPassports/{num}/events/{ev}` while passport is `PUBLIC` (unverified) | `DENIED permission-denied` (`L573`) | **VERIFIED** |
| **Suite K** | `firestore.rules.test.ts` Scenario K: owner private event append, owner public event append, public projection delete/rewrite, cross-org mutation vs `adminVerifyPassportIndependently()` | Non-admin attacks `DENIED`; authorized admin atomic `runTransaction` `ALLOWED` | **VERIFIED** |

---

## 3. Authorised Administrative Path & Finding Disposition

- `adminVerifyPassportIndependently()` (`src/services/adminService.ts` L218) operates inside `runTransaction`, keeping parent passport, custody event, public projection, public event mirror, and `auditLogs` consistent and restricted to `isPlatformAdmin()`.
- **Overall Disposition for `ADV-5` (`F04-5`):** **`VERIFIED`** — Phase 3B.8 completely closes the event/projection mutation bypasses reproduced in Phase 3B.7 (`P5` and `P9`).
- *(Related projection lifecycle note tracked separately under `RT-PRIV-1` / `RT3c` in [`PHASE_3B9_PUBLIC_PRIVACY_AUDIT.md`](PHASE_3B9_PUBLIC_PRIVACY_AUDIT.md): unauthenticated `getDoc` on `publicPassports` does not verify `exists(passports/$(passportId))` if an admin ever deletes the parent private passport.)*
