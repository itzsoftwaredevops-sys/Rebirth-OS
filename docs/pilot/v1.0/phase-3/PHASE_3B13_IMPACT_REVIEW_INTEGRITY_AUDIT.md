# Phase 3B.13 — Independent Audit: Impact Review Integrity (`AUD-3B11-5`)

**Mode:** Strict Independent Audit (Read-Only) · **HEAD:** `138c5c5` · **Live Production:** `2feb021` (unchanged)
**Verdict on `AUD-3B11-5`:** **VERIFIED**

## 1. Inspected Rules & Client Implementation
- [`firebase/firestore.rules`](../../../../firebase/firestore.rules) (lines 791–912):
  - Immutable `impactRecords/{recordId}/reviewEvents/{reviewEventId}` subcollection requiring exact 7-key whitelist (`hasOnly` + `hasAll`: `reviewEventId`, `impactRecordId`, `decision`, `reviewerUid`, `rationale`, `verifiedWeightGrams`, `reviewedAt`), `reviewedAt == request.time`, `reviewerUid == request.auth.uid`, `isPlatformAdmin()`, and atomic parent binding via `getAfter(parent).latestReviewEventId == reviewEventId` and `getAfter(parent).reviewedAt == request.time`; `allow update, delete: if false`.
  - Parent `impactRecords` update requiring `reviewedAt == request.time`, `!exists(.../reviewEvents/$(latestReviewEventId))` (anti-replay), `existsAfter`/`getAfter` parity across `reviewedAt`/`reviewerUid`/`decision`/`rationale`/`verifiedWeightGrams`, `List.concat()` append-one prefix check, and exact 5-key `reviewHistory[last]` whitelist (`reviewEventId`, `decision`, `reviewerUid`, `rationale`, `verifiedWeightGrams`), with zero client timestamp tolerance window.
  - All submission/measurement/evidence fields (`actorUid`, `resourceId`, `passportId`, `organisationId`, `createdAt`, `outcomeType`, `methodologyVersion`, `economicValueMinor`, `currencyCode`, `estimatedWeightGrams`, `measuredWeightGrams`, `evidenceReference`) locked immutable on update.
- [`src/services/adminService.ts`](../../../../src/services/adminService.ts) (`adminReviewImpactRecord()`): writes `reviewEvents/{id}` and parent `impactRecords/{id}` atomically with `serverTimestamp()`.

## 2. Direct Firestore Emulator Evidence (`npm run test:rules` — Scenario L)
Executed against the live Firestore Emulator (`28/28` tests passing, exit `0`, Scenario L passed in `1085ms` in the prior run and verified in the Phase 3B.13 `33.27s` run):

| Security Property Verified on Emulator | Result |
| :--- | :---: |
| Client-forged `reviewedAt` −90s, +90s, +1h future, 1999 backdated (parent + event) | **DENIED** |
| Extra unvalidated key (`injectedKey`) in `reviewHistory[last]` | **DENIED** |
| Missing required key (`reviewEventId`) in `reviewHistory[last]` | **DENIED** |
| Reordering, modifying, deleting, truncating, or double-appending `reviewHistory` | **DENIED** |
| Replaying an existing `reviewEventId` (`rev-1`) | **DENIED** |
| Parent-only update skipping `reviewEvents` / orphan `reviewEvents` without parent update | **DENIED** |
| Mutating or deleting existing `reviewEvents` doc (even as platform admin) | **DENIED** |
| Ordinary user creating `reviewEvents` doc or approving own record | **DENIED** |
| Concurrent reviewer (`super-admin`) with stale `reviewHistory` prefix | **DENIED** |
| Sequential second reviewer (`super-admin`) preserving full prefix | **ALLOWED** |
| Self-approval, short rationale, missing/cleared evidence, zero/float/negative weight, cross-org mutation | **DENIED** |
| Legitimate independent reviews (`rev-1`, `rev-2`, `rev-orga-ok`) | **ALLOWED** |

## 3. Assessment
`AUD-3B11-5` is **VERIFIED** via direct Firestore Emulator SDK operations.
