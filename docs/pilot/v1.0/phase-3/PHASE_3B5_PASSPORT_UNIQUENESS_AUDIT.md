# REBIRTH OS — Phase 3B.5: Passport Uniqueness (`F03-5`) Deep Security Audit (Audit C)

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Inspected Implementation:** [`src/services/passportService.ts`](../../../../src/services/passportService.ts) L130–242, [`firebase/firestore.rules`](../../../../firebase/firestore.rules) L272–318, [`src/features/resources/ResourceDetailPage.tsx`](../../../../src/features/resources/ResourceDetailPage.tsx) L38–50, [`tests/unit/passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts), [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts) Scenario K.  
**Verdict:** **`PARTIALLY VERIFIED`** — Mutual lock architecture is strong for new personal resources, **but** contains a blocking org-member issuance bug (`C-4`), legacy backfill gap, missing tenant parity check, and swallowed UI conflict messaging.

---

## 1. Architecture & Mutual-Lock Analysis

1. **Deterministic Lock Collection (`resourcePassportLocks/{resourceId}`):**
   - Keys directly on `resource.id`, making lock document identity match the physical resource 1:1.
   - `allow update: if false;` (`firestore.rules` L297) and `allow delete: if isSuperAdmin();` (L298).
   - Mutual `existsAfter` / `getAfter` handshake:
     - Creating `resourcePassportLocks/{resourceId}` (`L294–295`) requires `existsAfter(passports/$(passportId))` AND `getAfter(...).data.resourceId == resourceId`. An attacker **cannot** forge a standalone orphan lock to DoS another resource unless they also hold `canWriteOwnerOrOrg(...)` (L290–293) and create a valid backing passport in the same atomic transaction/batch.
     - Creating `passports/{passportId}` (`L310–313`) requires `exists(resources/$(resourceId))`, `!exists(resourcePassportLocks/$(resourceId))`, `existsAfter(resourcePassportLocks/$(resourceId))`, AND `getAfter(resourcePassportLocks/$(resourceId)).data.passportId == passportId`. Thus an attacker **cannot** bypass uniqueness by calling `setDoc(doc(db, 'passports', 'different-random-id'), ...)` directly, because Firestore fails if `resourcePassportLocks/{resourceId}` already exists (`!exists` false) or if no lock referencing `'different-random-id'` is created atomically alongside it (and `allow update: if false` prevents mutating an existing lock).
2. **Transaction Atomicity & Retrieval Compatibility:**
   - `issuePassportForResource()` (`passportService.ts` L193–239) executes inside `runTransaction`: reads `lockSnap` and `resSnap`, aborts cleanly with `PassportConflictError` if locked, and sets `lock`, `passports/{id}`, `passports/{id}/events/{ev}`, `publicPassports/{num}`, `publicPassports/{num}/events/{ev}`, and `auditLogs` atomically (6 writes, 2 pre-read checks — well within Firestore's 500-write / 20-`get` limit).
   - Existing retrieval paths (`listPassports`, `getPassportById`, `listPassportEvents`, `getPublicPassportByNumber`) query `passports` and `publicPassports` identically to `v0.9.3` without needing new indexes.

---

## 2. Verified Defects & Edge Cases (`C-4`)

### Defect 1 (`P1` — Functional Bug / Breakage): Org-Member Passport Issuance Fails Rules Check (`ownerUid`)
- **Code Mismatch:**
  - `passportService.ts` L143 sets `ownerUid: resource.ownerUid`.
  - `firestore.rules` L307 enforces: `&& request.resource.data.ownerUid == request.auth.uid` (without permitting an authorised active org member/admin `canWriteOrgData(resource.organisationId)` when `organisationId != null`).
- **Impact:** Inside any institutional/university/SME organisation (`org-a`), if Staff User A registers a laptop (`resource.ownerUid = 'staff-a'`, `organisationId = 'org-a'`) and Org Admin B clicks **Issue Digital Rebirth Passport**, Firestore **denies** the transaction with `PERMISSION_DENIED`! Every non-creator org admin or partner is locked out of issuing passports for org inventory.

### Defect 2 (`P1` — Legacy Production Data Gap): Pre-Phase-3B Passports Lack `resourcePassportLocks`
- Any resource on live `2feb021` (`rebirth-os`) that *already* had a `DigitalRebirthPassport` issued prior to Phase 3B has **no** `resourcePassportLocks/{resourceId}` document in Firestore.
- Therefore, until a read-only audit + authorised lock backfill runs, `!exists(/databases/$(database)/documents/resourcePassportLocks/$(resourceId))` evaluates **`true`** for every legacy already-issued resource, permitting duplicate second-passport issuance!

### Defect 3 (`P2`): Missing `organisationId` & `ownerUid` Consistency Check Against `resources/{resourceId}` in Rules
- Look at `firestore.rules` L314–317:
  - Lock creation checks `canWriteOwnerOrOrg(get(resources/$(resourceId)).data.ownerUid, get(resources/$(resourceId)).data.organisationId)`, **but** `passports` create L314–317 checks `request.resource.data.organisationId == null || canWriteOrgData(...)` **without** requiring `request.resource.data.organisationId == get(resources/$(resourceId)).data.organisationId`!
  - An org member belonging to two orgs (`org-a` and `org-b`) could create a passport for `org-a`'s resource while tagging `passports/{id}.organisationId = 'org-b'` (leaking org-a asset tracking into org-b) OR `organisationId: null` (hiding an org asset into personal scope).

### Defect 4 (`P3` — UI UX Defect): `ResourceDetailPage.tsx` Swallows `PassportConflictError`
- [`src/features/resources/ResourceDetailPage.tsx` L45–46](../../../../src/features/resources/ResourceDetailPage.tsx#L45-L46):
  ```tsx
  } catch {
    setFeedback({ tone: 'error', text: 'Failed to issue Digital Rebirth Passport.' });
  }
  ```
- Instead of using `sanitizeFirestoreError` or displaying `PassportConflictError.message` (*"A Digital Rebirth Passport has already been issued for this resource."*), users see generic `"Failed to issue Digital Rebirth Passport."`, and the page does not disable/replace the **Issue Digital Rebirth Passport** button when a lock/passport exists.

### Defect 5 (Test Scope Qualification): Contention Proof Quality
- `tests/unit/passportAtomic.test.ts` (8 tests) mocks `runTransaction` with a single-threaded in-memory map (`mockLiveDocs`). It proves branch behavior (`lockSnap.exists()` throws `PassportConflictError`), **not** true multi-client Firestore transaction serialization/retry behavior.
- `tests/security/firestore.rules.test.ts` Scenario K proves via real Firestore Emulator that once `resourcePassportLocks/res-a` exists, a second batch targeting `res-a` with a different passport ID (`pass-batch-dup`) is rejected (`assertFails`).
