# REBIRTH OS — Phase 3B.10: Impact Evidence & Review History Integrity (`RT-IMP-1`)

**Date (UTC):** `2026-12-12T21:05Z`  
**Finding ID:** `RT-IMP-1` *(related to `MET-01`, `F03-4`)*  
**Original Severity:** **P2**  
**Status:** **`FIXED LOCALLY`**

---

## 1. Root Cause

Phase 3B.9 red-team probe `RT4a` proved an authenticated platform admin performing an `APPROVED` update on `impactRecords` could simultaneously mutate `measuredWeightGrams: -500`, reorder historical `reviewHistory` elements (because `hasAll()` is order-insensitive), and supply a backdated `reviewedAt` timestamp string (`1999-01-01T00:00:00Z`).

---

## 2. Files & Functions Changed

- [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L755-L845) & mirrored identically in [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand):
  - `impactRecords` `allow create`: Added canonical `resourceId` regex guard matching `RT_DOM_3` (`^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`).
  - `impactRecords` `allow update`: Locked submission measurements and evidence immutable (`measuredWeightGrams`, `estimatedWeightGrams`, `evidenceReference`, `outcomeType`, `methodologyVersion`, `economicValueMinor`, `currencyCode`), constrained resulting `measuredWeightGrams` & `verifiedWeightGrams` strictly to `null` or positive integer (`is int && > 0`), replaced `hasAll()` with ordered exact append check `resource.data.reviewHistory.concat([lastEntry]) == request.resource.data.reviewHistory`, enforced `request.resource.data.reviewedAt == request.time`, and constrained `lastEntry.reviewedAt` (`is timestamp`, within `±2m` of `request.time`, monotonic vs prior `Timestamp` entry, exact `reviewerUid == request.auth.uid`, `decision`, `rationale`, `verifiedWeightGrams`).
- [`src/services/adminService.ts`](../../../../src/services/adminService.ts#L335): Refactored [`adminReviewImpactRecord()`](../../../../src/services/adminService.ts#L335) to run inside `runTransaction` reading the live document so prior `Timestamp` entries in `reviewHistory` stay bit-exact across multiple reviews, stamping top-level `reviewedAt: serverTimestamp()` and trailing entry `Timestamp.fromDate(new Date())`.
- [`src/domain/types.ts`](../../../../src/domain/types.ts), [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts) (`formatFirestoreTimestamp`), [`src/features/admin/AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx), and [`src/features/impact/ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx).
- [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts) (Scenario L) & [`tests/unit/impact.test.ts`](../../../../tests/unit/impact.test.ts).

---

## 3. Platform Constraint Documented (Array `serverTimestamp()`)

Cloud Firestore prohibits placing `serverTimestamp()` sentinel values inside array elements (`reviewHistory[]`). To guarantee fail-closed integrity within Firestore's type system without weakening timestamps to arbitrary strings:
- Top-level `reviewedAt` **must equal `request.time`** (`serverTimestamp()`).
- Each trailing `reviewHistory[last].reviewedAt` **must be a Firestore `Timestamp` within `±2m` of `request.time`** and monotonically `>=` the prior entry's `Timestamp`.

---

## 4. Adversarial Test Scenario & Actual Results

- Emulator Scenario L (`firestore.rules.test.ts`, `1063ms`, passed as part of `27/27` Exit `0`) verified all 12 `RT-IMP-1` scenarios:
  - Negative `measuredWeightGrams` (`-500`), zero weight (`0`), non-integer weight (`12.5`), reordered `reviewHistory`, modified historical entry rationale, deleted historical entry, double appended entries, backdated top-level string `reviewedAt`, backdated entry `Timestamp` (`1999-01-01`), and forged `reviewerUid`: **ALL DENIED**.
  - Multi-step legitimate `CORRECTION_REQUESTED` -> `APPROVED` (`INDEPENDENTLY_VERIFIED`, positive integer `verifiedWeightGrams: 1180`, exact prefix preserved): **ALLOWED**.

---

## 5. Remaining Limitation

Legacy impact documents created prior to this change whose historical `reviewHistory` elements hold ISO string timestamps are safely preserved on subsequent reviews (monotonic timestamp comparison skips non-Timestamp legacy entries while enforcing `Timestamp` + `±2m` on every new entry).
