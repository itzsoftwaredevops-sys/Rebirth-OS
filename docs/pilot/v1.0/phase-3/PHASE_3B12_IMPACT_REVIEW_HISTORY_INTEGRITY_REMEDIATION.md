# Phase 3B.12 — AUD-3B11-5: Impact Review-History Timestamp & Schema Integrity

**Mode:** Local remediation only · **HEAD:** `138c5c5` · **Live production:** `2feb021` (unchanged)
**Status:** FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION

## 1. Original defect
The rules allowed client-supplied `reviewHistory[last].reviewedAt` values within a ±2 minute window, so a `-90s` shift was accepted. Extra keys such as `injectedKey` were also accepted, because the entry had no `keys().hasOnly(...)` whitelist.

## 2. Remediation (Stage D strict rules)
File: [`firebase/firestore.rules`](../../../../firebase/firestore.rules), mirrored in the Stage A new-client branch.

- New immutable subcollection `impactRecords/{recordId}/reviewEvents/{reviewEventId}`:
  - exact 7-key schema (`hasOnly` + `hasAll`): `reviewEventId`, `impactRecordId`, `decision`, `reviewerUid`, `rationale`, `verifiedWeightGrams`, `reviewedAt`;
  - `reviewedAt == request.time` (server timestamp only, no tolerance window);
  - `reviewerUid == request.auth.uid`, platform admin only;
  - bound to the parent through `getAfter(parent).latestReviewEventId == reviewEventId`, so an orphan event cannot be created;
  - `allow update, delete: if false`.
- Parent `impactRecords` update:
  - `reviewedAt == request.time`;
  - `latestReviewEventId` must not exist before the write (`!exists`, anti-replay) and must exist afterwards with matching reviewer/decision/rationale/weight/time;
  - `reviewHistory` is strictly append-one: a `List.concat()` prefix of the old history;
  - the new entry is an exact 5-key map (`reviewEventId`, `decision`, `reviewerUid`, `rationale`, `verifiedWeightGrams`) and carries no client timestamp;
  - the existing self-approval, evidence and weight controls are preserved.
- Client: `adminReviewImpactRecord()` in [`src/services/adminService.ts`](../../../../src/services/adminService.ts) writes the `reviewEvents` document and the parent update atomically.

## 3. Emulator adversarial evidence
[`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts), Scenario L (rewritten to use atomic `reviewEvents` batches). All of the following are asserted in the passing run:

| Attack | Result |
| :--- | :---: |
| Forged `reviewedAt` −90s, +90s, +1h future, 1999 backdated (parent + event) | DENIED |
| `reviewHistory` entry with `injectedKey` | DENIED |
| Entry missing `reviewEventId` | DENIED |
| Reordered history | DENIED |
| Modified historical entry | DENIED |
| Deleted historical entry / truncated history | DENIED |
| Two entries appended in one write | DENIED |
| Replayed existing `reviewEventId` (`rev-1`) | DENIED |
| Parent update without `reviewEvents` doc | DENIED |
| Orphan `reviewEvents` doc without parent update | DENIED |
| Update or delete of an existing `reviewEvents` doc (admin) | DENIED |
| Ordinary user creating a `reviewEvents` doc | DENIED |
| Concurrent reviewer with stale history prefix | DENIED |
| Self-approval, short rationale, missing evidence, zero / float / negative weight, cross-org change | DENIED |
| Valid independent review (`rev-1`, `rev-2`); sequential super-admin review with full prefix | ALLOWED |

The final `npm run test:rules` run: 28/28 tests passed, exit code 0.

## 4. Limitations
- Firestore Rules cannot validate a server timestamp nested inside an array element, so `reviewHistory` entries carry no timestamp. The authoritative per-decision time is `reviewEvents/{id}.reviewedAt`.
- The Stage A legacy branch (see the AUD-3B11-1 report) intentionally keeps `2feb021` ISO-string semantics until Stage D.
