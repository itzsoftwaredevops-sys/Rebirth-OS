# REBIRTH OS — Phase 3B.8: Passport Initial Lifecycle Hardening (`ADV-4`)

**Date (UTC):** `2026-12-12T18:30Z`  
**Finding Covered:** `ADV-4` (**P2** — Initial Passport Creation Lifecycle & Outcome Guard)

---

## 1. Root Cause & Domain Alignment
Per [`src/domain/lifecycle.ts`](../../../../src/domain/lifecycle.ts) (`RESOURCE_LIFECYCLE_TRANSITIONS`), [`src/services/resourceService.ts`](../../../../src/services/resourceService.ts), and [`src/services/passportService.ts`](../../../../src/services/passportService.ts):
- Resources enter the platform at `REGISTERED` and advance through intake/assessment (`ASSESSED`) before marketplace listing (`LISTED`), matching (`MATCHED`), physical collection (`COLLECTED`), processing (`IN_PROCESSING`), or terminal resolution (`RECOVERED`, `UNRECOVERABLE`, `CANCELLED`).
- Previously, `passports` `allow create` checked only `verificationLevel == 'RECORDED'`, allowing a direct SDK caller to create a passport immediately at `currentStatus: 'RECOVERED'` and `finalOutcome: 'RECYCLED'` (`P4 -> ALLOWED`).

---

## 2. Implemented Rules Hardening ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L371) & [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand))

Both Stage D Strict and Stage A Expand `passports/{passportId}` `allow create` rules now enforce:
1. `request.resource.data.currentStatus in ['REGISTERED', 'ASSESSED']`
2. `request.resource.data.currentStatus == get(/databases/$(database)/documents/resources/$(request.resource.data.resourceId)).data.lifecycleStatus`
3. `!('finalOutcome' in request.resource.data) || request.resource.data.finalOutcome == null`

These preserve legitimate `issuePassportForResource()` execution for `REGISTERED` and `ASSESSED` resources while preventing direct SDK callers from forging post-listing custody states, terminal states, or non-null `finalOutcome` on creation.

---

## 3. Emulator Verification Evidence

Verified in [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts) Scenario K (`npm run test:rules` -> `25/25` passed, Exit `0`):
- Direct SDK batch creates attempting EVERY forbidden state (`LISTED`, `MATCHED`, `COLLECTED`, `IN_PROCESSING`, `RECOVERED`, `UNRECOVERABLE`, `CANCELLED`, `DISPUTED`, `SUSPENDED`, `REVOKED`), mismatched status (`ASSESSED` against `REGISTERED` resource), and non-null `finalOutcome: 'REUSED'` all failed with `PERMISSION_DENIED`.
- Legitimate creation on `REGISTERED` (`res-partner-only`) and `ASSESSED` (`res-org-race`) resources continued to succeed (`assertSucceeds`).

**Status:** **`FIXED LOCALLY`** (pending independent verification prior to deployment).
