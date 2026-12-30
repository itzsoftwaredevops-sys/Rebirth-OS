# REBIRTH OS — Phase 3B.7: Firestore Rules Adversarial Audit (`P1`–`P11` Probes)

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Target Rules:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules) (875 lines) + [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) (882 lines)

---

## 1. Independent Emulator Adversarial Matrix

Executed directly against the Firebase Firestore Emulator (`projectId: 'rebirth-os-3b7-adv'`) bypassing all UI/service Zod checks:

| Probe ID | Attack Scenario Tested | Expected Security Outcome | Actual Emulator Output | Security Assessment |
| :---: | :--- | :---: | :---: | :--- |
| **`P1`** | Legacy user (no `termsAcceptedAt`) sets backdated `termsAcceptedAt: '1999-01-01...'` on self-update | **DENIED** | **`ALLOWED`** | **GAP (`ADV-1`):** `preservesOriginalTermsAcceptedAt()` skips absent key |
| **`P2`** | Active user replays 2025 `REACCEPTANCE` doc to get fresh `latestPolicyAcceptedAt: serverTimestamp()` | **DENIED** | **`ALLOWED`** | **GAP (`ADV-2`):** Update rule omits `getAfter(...).data.acceptedAt == request.time` |
| **`P3`** | Active user writes extra `source: 'REGISTRATION'` doc into `policyAcceptances` post-signup | **DENIED** | **`ALLOWED`** | **GAP (`ADV-3`):** Subcollection omits `!exists(users/{uid})` for `'REGISTRATION'` |
| **`P4`** | User issues brand-new passport directly at `currentStatus: 'RECOVERED'`, `finalOutcome: 'RECYCLED'` | **DENIED** | **`ALLOWED`** | **GAP (`ADV-4`):** `passports` create omits `currentStatus`/`finalOutcome` constraints |
| **`P5`** | Owner appends private + public custody event to `INDEPENDENTLY_VERIFIED` passport without mutating parent passport | **DENIED** | **`ALLOWED`** | **GAP (`ADV-5`):** `events` create checks parent `ownerUid`/`org`, not `verificationLevel != 'INDEPENDENTLY_VERIFIED'` |
| **`P6a`** | User writes `@abdul_dutse\nleak@example.com +2348031234567` in public event `location` | **DENIED** | **`ALLOWED`** | **GAP (`ADV-6`):** `matches('.*@.*\\..*')` fails across `\n` and ignores `@handle`/phone |
| **`P6b`** | User writes phone/email/street PII into `publicPassports.manufacturer` & `.model` | **DENIED** | **`ALLOWED`** | **GAP (`ADV-6`):** Rules only inspect `resourceTitle` & `location`, not `manufacturer`/`model` |
| **`P7a`** | Platform admin approves `impactRecords` while simultaneously wiping `evidenceReference: ''` | **DENIED** | **`ALLOWED`** | **GAP (`ADV-7a`):** L702 checks `resource.data.evidenceReference` instead of `request.resource.data.evidenceReference` |
| **`P7b`** | Platform admin creates pre-tagged `INDEPENDENTLY_VERIFIED` `impactRecords` doc with `verifiedWeightGrams: null` | **DENIED** | **`ALLOWED`** | **GAP (`ADV-7b`):** `isPlatformAdmin()` bypasses `verificationLevel == 'RECORDED'` on create |
| **`P8`** | Platform admin standalone lifecycle skip (`ASSESSED -> RECOVERED`) on passport without altering `ownerUid` | **DENIED** | **`DENIED`** (`permission-denied` @ L355) | **VERIFIED (`C-2`):** Standalone admin lifecycle skip blocked cleanly |
| **`P9`** | Owner deletes public custody event from an `INDEPENDENTLY_VERIFIED` passport | **DENIED** | **`ALLOWED`** | **GAP (`ADV-5`):** `publicPassports/events` delete (L502–511) & parent delete (L450–458) omit `INDEPENDENTLY_VERIFIED` lock |

---

## 2. Collection-by-Collection Residual Parity Notes

- **`C-1` (`hasTrimmedMin`):** Enforced on `partners` (`statusReason`), `impactRecords` (`reviewRationale`), and `disputes` (`resolutionReason`). Note `supportTickets` create (L802–810) still checks `name.size() >= 1` / `message.size() >= 10` without `hasTrimmedMin`, so whitespace-only support tickets are possible via SDK.
- **`C-2` (Lifecycle Transitions & Admin Scope):** Verified working on `resources` (`L276–280`) and `passports` (`L355–361`, `P8` DENIED). Note `isValidLifecycleTransition()` allows returning from `DISPUTED` or `SUSPENDED` back to active stages per state machine design.
- **`C-3` (`reviewHistory`):** Verifies trailing element fields (`reviewerUid`, `decision`, `rationale`, `reviewedAt`). Minor residual gaps: prior element order inside `hasAll()` is unconstrained, `reviewHistory` isn't constrained to empty on create, and `verifiedWeightGrams` inside the trailing map entry isn't compared to top-level `verifiedWeightGrams`.
- **`F-1` (`stakeholderInterviews` L766–795):** Enforces `keys().hasOnly(...)`, `anonymisedConfirmed == true`, trimmed `referenceId`/`keyFindingsSummary`, and `recordedByUid` create/immutable checks. Minor residual gaps: `consentObtained == true` is not enforced by Rules, `createdAt` immutability on update is unchecked, and `referenceId` / `followUpActions` lack `@`/PII checks.
- **`disputes` (`L756–761`):** Admin update lacks immutability guards on `reporterUid`, `organisationId`, and `createdAt`.
