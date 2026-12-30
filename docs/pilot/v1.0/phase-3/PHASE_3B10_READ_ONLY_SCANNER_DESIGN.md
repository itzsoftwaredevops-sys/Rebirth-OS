# REBIRTH OS — Phase 3B.10: Bounded Read-Only Production Inventory Scanner Design (`RT-MIG-1`)

**Date (UTC):** `2026-12-12T21:05Z`  
**Finding ID:** `RT-MIG-1` *(Stage C Pre-Migration Readiness)*  
**Original Severity:** **P1 Pre-Migration Blocker**  
**Status:** **`FIXED LOCALLY`** *(Unit & Emulator Verified; Zero Live Execution)*

---

## 1. Root Cause

Previous queries in [`src/services/adminService.ts`](../../../../src/services/adminService.ts) defaulted to `limit(50)`, and no bounded paginated read-only scanner existed to feed 100% of `passports`, `resourcePassportLocks`, and `resources` documents into [`planPassportLockBackfill()`](../../../../src/domain/passportLockMigration.ts#L140).

---

## 2. Files & Functions Created

- [`src/services/passportLockInventoryScanner.ts`](../../../../src/services/passportLockInventoryScanner.ts):
  - [`scanPassportLockInventory()`](../../../../src/services/passportLockInventoryScanner.ts): bounded paginated scanner (validates integer `pageSize` within `1..500`, default `100`, plus `maxPagesPerCollection` circuit breaker).
  - [`createFirestorePageFetcher()`](../../../../src/services/passportLockInventoryScanner.ts): Firestore modular SDK adapter ordering deterministically by `documentId()` (`__name__`) with `startAfter(cursor)` and `limit(pageSize)`.
  - [`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts): Emulator integration test exercising `scanPassportLockInventory()` via `createFirestorePageFetcher()` across page boundaries.

---

## 3. Scanner Guarantees & Telemetry Model

1. **Bounded Reads Only:** Enforces `1 <= pageSize <= 500`; never issues unbounded `getDocs(collection(db, ...))`.
2. **Cursor & Duplicate Protection:** Tracks `seenCursors` and `seenDocIds` across pages; aborts immediately with `status: 'FAILED_REPEATED_CURSOR'` and `completed: false` on repeated cursors, missing cursors with `hasMore: true`, or repeated document IDs.
3. **Granular Collection Telemetry (`CollectionScanTelemetry`):** Reports `collection`, `documentsScanned`, `pagesProcessed`, `lastCursor`, `completed`, `emptyCollection`, `skippedRecords`, `failedPages`, `repeatedCursorDetected`, `status`, and `error`.
4. **Empty vs Failed Separation:** An empty collection returns `status: 'COMPLETE_EMPTY'` (`emptyCollection: true, documentsScanned: 0, completed: true`), whereas any page fetch error returns `status: 'INCOMPLETE'` (`completed: false, failedPages >= 1`) and forces `plan.eligibleForBackfill = false` and `plan.readyToBackfill = []`.
5. **Cross-Page Conflict Correlation:** Correlates all fetched `passports`, `resourcePassportLocks`, and `resources` in [`planPassportLockBackfillFromInventory()`](../../../../src/domain/passportLockMigration.ts) regardless of which page each record arrived on.

---

## 4. Adversarial Test Scenario & Actual Results

- [`tests/unit/passportLockInventoryScanner.test.ts`](../../../../tests/unit/passportLockInventoryScanner.test.ts) (`8/8` passed) + [`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts) (`4/4` passed):
  - Cross-page duplicate passport conflict spanning `pageSize: 2` (`COMPLETE`, 1 conflict, 1 safe backfill).
  - Repeated cursor injection (`FAILED_REPEATED_CURSOR`, `eligibleForBackfill: false`, `readyToBackfill: []`).
  - Failed page 2 retrieval preserving `lastCursor: 'p-1'`, `failedPages: 1`, and blocking backfill eligibility.
  - Empty collections (`COMPLETE_EMPTY`, `0` docs scanned) cleanly separated from failed scans.
  - Multi-page dataset (`260` records, `6` pages at `pageSize: 50`) deterministic across reversed input orders.
  - Real Firestore Emulator paginated scan (`pageSize: 2`, `3` pages, `5` passports) verified cleanly (`440ms`).

---

## 5. Remaining Limitation

Scanner was **NOT** executed against live production (`https://rebirth-os.web.app` / project `rebirth-os`), strictly honoring Phase 3B.10 read-only boundaries. Live Stage C execution requires separate operator authorization and Stage B deployment completion.
