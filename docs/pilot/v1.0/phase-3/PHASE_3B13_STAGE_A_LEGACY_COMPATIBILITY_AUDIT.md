# Phase 3B.13 — Independent Audit: Stage A Legacy Compatibility (`AUD-3B11-1`)

**Mode:** Strict Independent Audit (Read-Only) · **HEAD:** `138c5c5` · **Live Production:** `2feb021` (unchanged)
**Verdict on `AUD-3B11-1`:** **VERIFIED**

## 1. Exact Live `2feb021` Implementation Inspected
Via `git show 2feb021:src/services/adminService.ts` and `git show 2feb021:src/services/auditService.ts`:
- `adminReviewImpactRecord()` executes a **2-document `writeBatch`**:
  1. `batch.update(doc(db, 'impactRecords', record.id), { reviewStatus, reviewedByUid, reviewedAt: now /* ISO string */, reviewRationale, verificationLevel, verifiedWeightGrams, reviewHistory: [...existing, { decision, reviewerUid, rationale, verifiedWeightGrams, reviewedAt: now }] })`.
  2. `batch.set(doc(collection(db, 'auditLogs')), buildAuditLogPayload({ actorUid: reviewerUid, organisationId, action: 'IMPACT_RECORD_REVIEWED', targetCollection: 'impactRecords', targetId: record.id, metadata: {...} }, now))`.

## 2. Inspected Stage A Rules Narrowing
[`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) (lines 805–905):
- Applies the legacy branch **only** when `!('latestReviewEventId' in request.resource.data)`.
- Enforces **all** non-timestamp security controls identically on both branches: `isPlatformAdmin()`, immutable `actorUid`/`resourceId`/`passportId`/`organisationId`/`createdAt`/`outcomeType`/`methodologyVersion`/`economicValueMinor`/`currencyCode`/`estimatedWeightGrams`/`measuredWeightGrams`/`evidenceReference`, anti-self-approval (`request.auth.uid != resource.data.actorUid`), `evidenceReference` >= 3 chars and positive integer `verifiedWeightGrams` for `APPROVED`/`INDEPENDENTLY_VERIFIED`, append-only `List.concat()` prefix, exact 5-key legacy `reviewHistory` entry whitelist, and UTC ISO regex matching parent `reviewedAt`.
- Not a broad exception: it preserves tenant isolation, reviewer authorization, and evidence immutability.

## 3. Direct Firestore Emulator Verification (`probe_emulator_3b13.mjs` + `npm run test:rules`)

| Emulator Probe | Rules | Observed Result |
| :--- | :--- | :---: |
| Exact `2feb021` 2-doc `writeBatch` (`impactRecords` + `auditLogs`) — 1st review (`CORRECTION_REQUESTED`) | Stage A | **ALLOWED** |
| Exact `2feb021` 2-doc `writeBatch` (`impactRecords` + `auditLogs`) — 2nd sequential review (`APPROVED`) | Stage A | **ALLOWED** |
| Legacy branch self-approval (`impAdminOwn`) | Stage A | **DENIED (`permission-denied`)** |
| Legacy branch extra `injectedKey` inside `reviewHistory` | Stage A | **DENIED (`permission-denied`)** |
| Legacy branch clearing `evidenceReference: ''` | Stage A | **DENIED (`permission-denied`)** |
| Legacy branch called by ordinary user (`owner1`) | Stage A | **DENIED (`permission-denied`)** |
| Legacy public passport (`no publicEventIds`) `getDocs` timeline | Stage A | **ALLOWED (`docs=1`)** |
| New Phase 3B.12 atomic `reviewEvents` batch (`expandContractCompatibility.test.ts`) | Stage A | **ALLOWED** |
| Exact `2feb021` 2-doc `writeBatch` (`impactRecords` + `auditLogs`) | Stage D | **DENIED (`permission-denied`)** |

## 4. Assessment
`AUD-3B11-1` is **VERIFIED** directly on the Firestore Emulator using the exact `2feb021` 2-document batch payload. Both live `2feb021` Hosting and new local Hosting operate cleanly against Stage A Rules, and `2feb021` legacy writes remain blocked on Stage D Strict Rules.
