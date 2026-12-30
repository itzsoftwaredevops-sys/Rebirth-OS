# REBIRTH OS — Phase 3B.11: Migration & Scanner Adversarial Audit (`RT-MIG-1`)

**Audit Date (UTC):** `2026-12-12T21:40Z`  
**Audit Mode:** Strict Audit-Only (Zero code edits, zero production scans)  
**Inspected Files:** [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts), [`src/services/passportLockInventoryScanner.ts`](../../../../src/services/passportLockInventoryScanner.ts), [`tests/unit/passportLockInventoryScanner.test.ts`](../../../../tests/unit/passportLockInventoryScanner.test.ts), [`tests/unit/passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts), [`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts)  
**Overall Disposition:** **`PARTIALLY VERIFIED`** *(Fail-closed safety & scanner pagination verified; minor `P3` telemetry counter undercount `AUD-3B11-4` found)*

---

## 1. Adversarial Probe Results

| Probe / Control | Test Scenario | Observed Result | Verdict |
| :--- | :--- | :--- | :---: |
| **3 Locks -> 1 Resource (`AUD_MIG_1`)** | 1 passport + 3 locks sharing `res-3` fed into `planPassportLockBackfill()` | `safeBackfillCandidates: 0`, `quarantineCandidates: 1` (`DUPLICATE_LOCK_ID`); `readyToBackfill: []` | **VERIFIED** *(Safety)* / **`AUD-3B11-4`** *(P3 Counter)* |
| **Shared Passport / Cross-Resource Locks** | 2 locks referencing same `passportId` (`p-shared`) + cross-resource `LOCK_PASSPORT_RESOURCE_MISMATCH` | Both quarantined (`PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS` & `LOCK_PASSPORT_RESOURCE_MISMATCH`) | **VERIFIED** |
| **Page Size Boundaries (`AUD_MIG_2`)** | Tested `pageSize` values `0`, `1`, `500`, `501`, `1.5` | `0`, `501`, `1.5` threw `Invalid scanner pageSize`; `1` and `500` **ALLOWED** | **VERIFIED** |
| **Permission-Denied Scan (`MIG_permDeniedScan`)** | Real Emulator scan run as ordinary user (`u1`) with `createFirestorePageFetcher(u1)` | `completed: false`, `status: 'INCOMPLETE'`, `failedPages: 3`, `plan.readyToBackfill: []` (`eligibleForBackfill: false`) | **VERIFIED** |
| **Deleted Cursor Doc Mid-Scan (`MIG_deletedCursorScan`)** | Deleted `page.nextCursor` document (`passports/z-p2`) in Emulator right after Page 1 before Page 2 (`startAfter('z-p2')`) | `completed: true`, `status: 'COMPLETE'`, remaining docs cleanly fetched (`passportsScanned: 8` across collections) | **VERIFIED** *(Firestore `startAfter(string)` handles deleted cursor IDs cleanly)* |
| **`COMPLETE_EMPTY` vs `INCOMPLETE_ERROR` & Cross-Page Conflicts** | Empty collection scan vs Page 2 throw vs cross-page duplicate | Empty -> `COMPLETE_EMPTY` (`0` docs); Page 2 throw -> `INCOMPLETE` (`eligibleForBackfill: false`); Cross-page conflict -> quarantined | **VERIFIED** |

---

## 2. Residual Finding — `AUD-3B11-4` (P3 Summary Undercount)

- **Observed Evidence (`AUD_MIG_1_3locksSummary`):** When `planPassportLockBackfill()` received 3 locks with matching `id: 'res-3'`, `summary.quarantineCandidates` was `1` and `summary.safeBackfillCandidates` was `0` (safe fail-closed), **however** `summary.duplicateLocks` reported `0` and `summary.conflictingMappings` reported `0` because `DUPLICATE_LOCK_ID` early-continued past the per-resource summary counters and wasn't included in `conflictingMappingsCount`.
- **Recommendation (Next Remediation Phase):** Increment `duplicateLocks` and `conflictingMappings` accurately on `DUPLICATE_LOCK_ID` and `DUPLICATE_PASSPORT_ID` categories.
