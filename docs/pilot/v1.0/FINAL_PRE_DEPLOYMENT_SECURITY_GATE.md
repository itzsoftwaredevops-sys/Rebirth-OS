# REBIRTH OS — Final Pre-Deployment Security Gate

**Audit Date (UTC):** `2026-12-12T10:20Z`  
**Target Commit (`HEAD`):** `d0f6831` (`d0f68319e11f76489268822f31b9f0b6cac799f0`) on `main`  
**Live Production Release:** `cb89110` (`https://rebirth-os.web.app`, project `rebirth-os`, Spark plan `$0/month`)  
**Execution Mode:** Read-only code/rules verification + documentation gate (zero `firebase deploy`, zero `git push`, zero `git commit`, zero production writes)

---

## 1. Git Baseline & Verification Integrity

- **Branch:** `main`
- **`HEAD`:** `d0f68319e11f76489268822f31b9f0b6cac799f0` (`d0f6831`)
- **Pre-Report Working Tree:** Clean (`git status --short` empty before creating this report); `.env.local` gitignored/untouched.
- **Prior Local Verification (`d0f6831` @ `2026-12-12T10:10:45Z`–`10:12:00Z`):** `npm run typecheck` (`0`), `npm run test` (`13` files, `59/59` pass), `npm run test:rules` (`1` file, `19/19` real Emulator tests pass), `npm run build` (`0`), `npm audit --omit=dev` (`0` vulnerabilities).

---

## 2. Check 1 — `F-01` Legacy Support Notes Audit

### 2.1 Five-Point Technical Assessment
1. **Can any existing production `supportTickets` parent doc contain `internalNotes`?**
   - **Codebase Forensics (`cb89110` vs `d0f6831`):** `git grep -n "internalNotes" cb89110 -- src/ firebase/` returns **`0` matches**. Live `cb89110` contained zero application UI or service code capable of writing `internalNotes`, and `supportTickets` `allow create` in `cb89110` restricted creation strictly to 8 keys (`name`, `email`, `organisation`, `topic`, `message`, `userUid`, `status`, `createdAt`). `internalNotes` was introduced later in undeployed commit `fc3b21c`.
   - **Production Data Status — `UNVERIFIED`:** Live production Firestore `supportTickets` documents could **not** be queried read-only from this environment without privileged Console/Admin access, and `cb89110` allowed arbitrary updates by admins/submitters (`allow read, update: if isPlatformAdmin() || (isActiveUser() && resource.data.userUid == request.auth.uid)`). **Do not assume production records are clean without operator inspection.**
2. **Can ordinary ticket submitters read legacy parent-level `internalNotes` via direct Firestore SDK?**
   - **YES.** Firestore Security Rules authorize entire documents (`firebase/firestore.rules` L567–568: `allow read: if isPlatformAdmin() || (isActiveUser() && resource.data.userUid == request.auth.uid);`). If any document contains a top-level `internalNotes` field, client-side stripping (`supportService.ts` L37) does not prevent reading it via direct `getDoc()` or Chrome DevTools Network payloads.
3. **Does the new `privateNotes` architecture completely isolate new notes?**
   - **YES.** `adminUpdateSupportTicket()` (`src/services/adminService.ts` L440–453) writes confidential notes solely to `supportTickets/{ticketId}/privateNotes/admin`, governed by `firebase/firestore.rules` L573–575 (`allow read, write: if isPlatformAdmin();`). Parent-doc `allow update` (`L569–570`) rejects any write carrying `internalNotes` (`!('internalNotes' in request.resource.data)`). Verified in Emulator Scenario `M` (`tests/security/firestore.rules.test.ts` L1328–1356).
4. **Lazy cleanup vs. complete migration:**
   - `adminUpdateSupportTicket()` strips parent `internalNotes` via `deleteField()` (`adminService.ts` L445) **lazily**—only when an administrator updates that specific ticket. Untouched legacy tickets would remain exposed until edited unless audited/migrated up front.
5. **Remaining codebase references to parent `internalNotes`:**
   - **Writes:** `0` client or rule paths allow writing parent `internalNotes`.
   - **Reads:** `adminListSupportTickets()` (`src/services/adminService.ts` L420) keeps a display fallback (`data.internalNotes ?? null`) when `privateNotes/admin` is absent; `listUserSupportTickets()` (`src/services/supportService.ts` L37) retains defensive JS stripping (`const { internalNotes: _internalNotes, ...safeTicket } = data;`).

### 2.2 Documented Safe Migration Plan (Not Executed)
1. **Operator Read-Only Console Audit:** Open **Firebase Console → Firestore → `supportTickets`** on `rebirth-os` and inspect existing documents to verify whether any document contains a top-level `internalNotes` field.
2. **Zero-Records Path (`0` docs with `internalNotes`):** Record the verified count (`0`) and proceed to controlled deployment.
3. **Migration Path (If `>= 1` docs contain `internalNotes`):**
   - Deploy `d0f6831` Firestore Rules first (`firebase deploy --only firestore:rules --project rebirth-os`).
   - Either open and save each affected ticket in `/admin/support` (which atomically copies notes to `privateNotes/admin` and deletes parent `internalNotes` via `deleteField()`) or execute an explicitly authorized one-off `SUPER_ADMIN` batch moving `supportTickets/{id}.internalNotes` → `supportTickets/{id}/privateNotes/admin` + `internalNotes: deleteField()`, then confirm `0` parent docs still hold `internalNotes`.

---

## 3. Check 2 — `F-02` Passport Atomicity & Tamper Resistance

| Function | Exact Transaction / Batch Boundary & Atomicity | Consistency, Audit Trail & Failure Handling |
| :--- | :--- | :--- |
| **`adminVerifyPassportIndependently()`** ([`adminService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/adminService.ts#L215-L281)) | Single `runTransaction(db, ...)` reading `passports/{id}` + `publicPassports/{num}`, updating/creating `INDEPENDENTLY_VERIFIED` on both, and writing `PASSPORT_INDEPENDENTLY_VERIFIED` to `auditLogs`. | Zero silent `.catch(() => undefined)`; failures abort the entire transaction and surface cleanly in [`AdminPassportsPage`](file:///c:/Users/HP/Rebirth-OS/src/features/admin/AdminPages.tsx#L358-L390). *(Updates verification tier without appending a custody event; verified in Emulator Scenario `K`.)* |
| **`issuePassportForResource()`** ([`passportService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/passportService.ts#L127-L216)) | Single all-or-nothing 5-doc `writeBatch(db)`: `passports`, `passports/events`, `publicPassports`, `publicPassports/events`, and `auditLogs`. | Either all 5 documents commit or zero persist (`getAfter`/`existsAfter` verified in Emulator Scenario `K`). |
| **`appendCustodyEvent()`** ([`passportService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/passportService.ts#L316-L434)) | Single `runTransaction(db, ...)` with live `tx.get(passportRef)`, `latestEventHash` optimistic concurrency guard (`PassportConflictError`), `canTransitionLifecycleStatus()`, SHA-256 chain hash, `publicPassports` sync, and `auditLogs`. | Pre-allocated `eventRef`/`auditRef` guarantee retry idempotency; verified in Emulator Scenario `K`. |
| **`togglePassportVisibility()`** ([`passportService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/passportService.ts#L436-L529)) | `runTransaction(db, ...)` with `publicVisibility` conflict guard; `PUBLIC → PRIVATE` deletes `publicPassports/{num}` + public event mirrors atomically; `PRIVATE → PUBLIC` recreates `publicPassports/{num}` + exact-match event copies + `auditLogs`. | Pre-read queries before transaction are capped at `limit(100)`; verified across `PUBLIC ↔ PRIVATE` + existing `ATTESTED` copy in Emulator Scenario `K`. |

- **Public Mirror Fabrication Check:** Public event mirrors **cannot** fabricate or modify private custody events. Private `passports/{passportId}/events/{eventId}` is strictly `allow update, delete: if false;` (`firebase/firestore.rules` L262) and never reads `publicPassports`. The public event exact-copy branch (`L335–340`) validates against an already-committed private event (`exists()`/`get()`). *(Non-blocking defense-in-depth note under `F-03`: an authorized passport owner calling the raw SDK could write an unlinked `RECORDED` entry on `publicPassports/events` without touching private history, but cannot forge `ATTESTED`/`INDEPENDENTLY_VERIFIED` or private records.)*

---

## 4. Check 3 — Firestore Rules Compatibility & Remaining `F-03` / `F-04` Gaps

All seven security controls are enforced in [`firebase/firestore.rules`](file:///c:/Users/HP/Rebirth-OS/firebase/firestore.rules) (`616` lines) and verified by `19/19` Emulator scenarios (`2026-12-12T10:12:00Z`):

1. **No ordinary-user privilege escalation:** Users lock create to `platformRole == 'USER'`, only `isSuperAdmin()` changes `platformRole` (`L96–111`), org admins cannot assign `PLATFORM_ADMIN`/`SUPER_ADMIN` (`L141–156`), and partner self-approval is blocked (`!isOrgMember`, `L446`).
2. **No user access to private support notes:** `supportTickets/{ticketId}/privateNotes/{noteId}` is strictly `isPlatformAdmin()` (`L573–575`), and parent-doc updates block `internalNotes` (`L569–570`).
3. **No unauthorized passport event modification:** Private `passports/{id}/events` are `allow update, delete: if false;` (`L262`), `create` checks `actorUid == auth.uid` and `canWriteOwnerOrOrg`; `publicPassports/events` `allow update: if false;` (`L343`) and `delete` is restricted to `isPlatformAdmin()` or authorized parent-passport owners (`L344–353`).
4. **No arbitrary verification-tier changes:** `RECORDED` only on `create`; `ATTESTED` locked to `isPartnerMember`; `INDEPENDENTLY_VERIFIED` locked to `isPlatformAdmin()` (`L205, L219–229, L251–258, L327–340`).
5. **No public exposure of private passport data:** Raw `passports` require tenant/owner membership (`L201`); `publicPassports` forbids `list` (`L269`) and enforces strict 12-field (`L272–285`) and 7-field (`L312–320`) zero-PII whitelists; `publicPassports/events` `get` requires `resource == null || exists(parent)` (`L307–309`).
6. **No unauthorized audit-log changes:** `auditLogs` enforce `actorUid == auth.uid` + org membership on `create` and `allow update, delete: if false;` globally (`L580–596`).
7. **No `HAZARDOUS_DAMAGED` marketplace listings:** `listings` `create` and `update` enforce `request.resource.data.condition != 'HAZARDOUS_DAMAGED'` (`L365, L379`).

**Remaining Non-Blocking `F-03` / `F-04` Gaps (Deferred to Phase 3):**
- **`F-03`:** Direct SDK parity rules not yet added for passport `RESOURCE_LIFECYCLE_TRANSITIONS`, mandatory partner `UNDER_REVIEW` step / 5-char `statusReason`, immutable `impactRecords.reviewHistory` append check (authoritative trail lives in immutable `auditLogs`), 1:1 `resources/{id}` duplicate-passport lock, and requiring private event backing for `RECORDED` public event writes.
- **`F-04`:** Public passport `resourceTitle` and `location` rely on operator/user SOP City/State hygiene (no programmatic PII regex filter).

---

## 5. Check 4 — Deployment & Rollback Compatibility (`F-05`)

**Critical CLI Fact:** `firebase deploy --only firestore:rules,hosting` executes multi-target deploys sequentially under the hood and is **NOT atomic**. Deployment must be performed as **two explicit sequential steps**:

### 5.1 Backward Compatibility Proof (`cb89110` Hosting + `d0f6831` Rules)
Every modified rule block in `d0f6831` accepts all valid queries/mutations emitted by live `cb89110` Hosting:
- **`passports` / `publicPassports` (`getAfter`/`existsAfter`):** Identical outcome on sequential `cb89110` writes (parent already committed) while enabling atomic `d0f6831` batches.
- **`partners`:** `L435` retains `'PENDING'` alongside `'DRAFT'`/`'SUBMITTED'`; admin updates work seamlessly.
- **`impactRecords`:** `L467–468` treats `reviewStatus` and `reviewedByUid` as optional on `create` so `cb89110` payloads succeed cleanly.
- **`supportTickets` / `disputes`:** Public `allow create` 8-key schema unchanged; `isPlatformAdmin()` short-circuits `disputes` reads cleanly.
- **`listings`:** Blocking `condition == 'HAZARDOUS_DAMAGED'` is consistent with both `cb89110` (`HAZARDOUS_DAMAGED` banned since `0ca48f7`) and `d0f6831`.
- **Reverse direction warning:** `d0f6831` Hosting **CANNOT** operate safely on `cb89110` Rules (atomic passport issuance, `DRAFT`/`SUBMITTED` partner apps, and `privateNotes` subcollection would fail).

### 5.2 Sequential Deployment & Recovery Runbook (Commands for Operator Authorization Later)
1. **Pre-Deployment Checks:** Confirm `git rev-parse HEAD == d0f6831`, clean working tree, `VITE_FIREBASE_APP_CHECK_SITE_KEY` set in `.env.local`, `npm run typecheck && npm run test && npm run test:rules && npm run build && npm audit --omit=dev` passing, and **Check 1** `supportTickets` console audit `= 0` legacy `internalNotes` docs.
2. **Step 1 — Rules First:** `firebase deploy --only firestore:rules --project rebirth-os` → confirm Rules release succeeds in CLI/Console. *(Safe live state: `cb89110` Hosting + `d0f6831` Rules.)*
3. **Step 2 — Hosting Second:** `firebase deploy --only hosting --project rebirth-os` → confirm Hosting release succeeds.
4. **Post-Deployment Smoke Checks:** Run read-only Playwright smoke (`Public routes, unauthenticated redirects, and mobile viewport responsiveness`), inspect CSP headers, verify App Check `HTTP 200` on `:exchangeRecaptchaEnterpriseToken`, and perform an isolated non-`SUPER_ADMIN` workflow verification.
5. **Hosting Rollback (Primary Recovery):** Roll back **Hosting only** in Firebase Console (**Hosting → Release history → `cb89110` → Rollback**). Keep `d0f6831` Rules active while cached browser tabs drain.
6. **Rules Rollback Condition:** Roll back `firestore.rules` **only after** Hosting has been rolled back to `cb89110` and active Phase 2 browser sessions have drained—never while `d0f6831` Hosting is live.
7. **Partial Failure Recovery:**
   - *Rules succeed, Hosting fails:* **Safe.** Leave `d0f6831` Rules live (`cb89110` Hosting stays compatible); diagnose/retry Hosting deploy.
   - *Rules fail:* **STOP immediately.** Do **NOT** deploy Hosting; fix Rules issue and re-verify `npm run test:rules`.

---

## 6. App Check & Operational Field Gates

- **App Check Status:** **`TOKEN VERIFIED`** (`ReCaptchaEnterpriseProvider` / Google Cloud Fraud Defense; **Enforcement OFF**). Keep enforcement **OFF** during deployment until **48–72 hours** of Firebase Console monitoring confirms **Verified Requests > 95%**.
- **Operational Field Gates (All Open — Block Physical Asset Intake Regardless of Code Deploy):**
  1. External Nigerian legal counsel review of NDPA 2023 notices, cross-border cloud storage, and 30-day manual DSAR procedures (`G-03`).
  2. Offline premise/permit vetting (`>= 1` Repair, `>= 1` Refurbisher, `>= 1` Permitted Recycler) before `VERIFIED` partner approval.
  3. Signed pilot participation agreements with initial Dutse/Jigawa organisations.
  4. Completion of 48–72h App Check `> 95%` verification telemetry before Firestore enforcement.

---

## 7. Explicit Pre-Deployment Security Gate Recommendation

### **Classification: `B — CONDITIONALLY APPROVED`**

Commit `d0f6831` satisfies all code-level security, passport atomicity, Firestore Rules (`19/19` Emulator pass), Spark compatibility, and build gates. It **cannot** be classified as `A — APPROVED FOR CONTROLLED DEPLOYMENT` strictly because live production `supportTickets` documents could not be inspected read-only from this environment, leaving **Check 1 legacy-data cleanliness unverified** (`UNVERIFIED`).

**To elevate to `A — APPROVED FOR CONTROLLED DEPLOYMENT` and deploy safely:**
1. Operator performs a read-only inspection of `supportTickets` in Firebase Console and confirms **`0` documents** contain a top-level `internalNotes` field (or executes the Section 2.2 migration plan if any exist).
2. Operator issues explicit deployment authorization to execute the sequential rollout: first `firebase deploy --only firestore:rules --project rebirth-os`, then `firebase deploy --only hosting --project rebirth-os`.
