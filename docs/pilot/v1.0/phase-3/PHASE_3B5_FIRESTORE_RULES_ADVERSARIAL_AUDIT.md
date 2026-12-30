# REBIRTH OS — Phase 3B.5: Firestore Rules Adversarial Direct-SDK Audit (Audit C)

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Target:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules) (`786` lines) vs. [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts)  
**Note on `F03-5`:** See dedicated deep audit in [`PHASE_3B5_PASSPORT_UNIQUENESS_AUDIT.md`](PHASE_3B5_PASSPORT_UNIQUENESS_AUDIT.md).

---

## 1. Rule-by-Rule Verification (`F03-1` – `F03-7`)

### `F03-1` — Resource & Passport Lifecycle Transitions (`PARTIALLY VERIFIED`)
- **Rules Inspected:** [`firebase/firestore.rules` L77–87](../../../../firebase/firestore.rules#L77-L87), L247–254 (`resources`), L319–339 (`passports`).
- **Verified Protection:** `isValidLifecycleTransition(fromStatus, toStatus)` accurately mirrors `RESOURCE_LIFECYCLE_TRANSITIONS` (`src/domain/lifecycle.ts` L7–38). Terminal states (`RECOVERED`, `UNRECOVERABLE`, `CANCELLED`) only permit staying unchanged (`fromStatus == toStatus`), and direct-SDK status skips (`REGISTERED → COLLECTED` on passports, `REGISTERED → RECOVERED` on resources) fail in **Emulator Scenario K**.
- **Finding `C-2` (`P2`):** On both `resources` (L247) and `passports` (L319), `allow update: if isPlatformAdmin() || (...)` puts `isPlatformAdmin()` outside the lifecycle and immutable-field guards. A `PLATFORM_ADMIN` calling the SDK directly can mutate `ownerUid`, `resourceId`, `passportNumber`, or force invalid terminal status regressions (`RECOVERED → REGISTERED`). *(Scoping `adminVerifyPassportIndependently()` legitimately needs `verificationLevel`, not `ownerUid` or illegal status skips.)*

### `F03-2` — Partner 7-State Lifecycle (`VERIFIED`)
- **Rules Inspected:** [`firebase/firestore.rules` L89–102](../../../../firebase/firestore.rules#L89-L102), L549–575 (`partners`).
- **Verified Protection:**
  - `isValidPartnerTransition()` mirrors `PARTNER_VERIFICATION_TRANSITIONS` including `PENDING → SUBMITTED` normalization.
  - Promoting `toStatus == 'VERIFIED'` strictly requires `normalizePartnerStatus(resource.data.verificationStatus) == 'UNDER_REVIEW'` **and** `!isOrgMember(resource.data.organisationId)`.
  - Ordinary users and org admins remain locked to `DRAFT`/`SUBMITTED` within `DRAFT`/`REJECTED`/`EXPIRED` records.
  - **Emulator Scenario M** confirms direct admin jump to `VERIFIED` prior to `UNDER_REVIEW` fails (`assertFails`), org-admin `VERIFIED` fails, and `SUBMITTED → UNDER_REVIEW → VERIFIED` succeeds.

### `F03-3` — Mandatory Reason & Rationale Length Validation (`PARTIALLY VERIFIED`)
- **Rules Inspected:** `partners` L562–566 (`statusReason`), `impactRecords` L622–623 (`reviewRationale`), `disputes` L698–703 (`resolutionReason`).
- **Verified Protection:** Nulls and short strings (`"ok"`, `"no"`) are denied in **Emulator Scenarios L & M**.
- **Finding `C-1` (`P2` — Direct-SDK Whitespace Bypass):** Firestore Rules `.size() >= 5` counts whitespace bytes without trimming (unlike `adminService.ts` `.trim().length < 5`). Calling `updateDoc()` directly with `statusReason: '     '`, `reviewRationale: '     '`, or `resolutionReason: '     '` (five spaces) **succeeds**, bypassing mandatory rationale accountability. Fixable cleanly via `.matches('.*\\S.*')` or `.trim().size() >= 5` *(note: CEL regex `matches` checks non-whitespace cleanly)*.

### `F03-4` — Impact Review History Integrity (`PARTIALLY VERIFIED`)
- **Rules Inspected:** [`firebase/firestore.rules` L624–633](../../../../firebase/firestore.rules#L624-L633).
- **Verified Protection:** Prevents ordinary users from updating `impactRecords`, prevents removing/overwriting prior array elements via `request.resource.data.reviewHistory.hasAll(resource.data.reviewHistory)` + `size() == prev + 1`, and denies history rewrite in **Emulator Scenario L**.
- **Finding `C-3` (`P2`):**
  1. Rules do not inspect elements inside `reviewHistory` (a platform admin via SDK can append a map claiming `reviewerUid: 'another-uid'` or omit `rationale`/`reviewedAt` keys, and does not enforce `reviewedByUid == request.auth.uid`).
  2. `.hasAll()` is set-membership rather than prefix ordering (`[newEntry, ...oldEntries]` vs `[...oldEntries, newEntry]`).

### `F03-5` — Passport Uniqueness Lock (`PARTIALLY VERIFIED`)
- **Cross-Reference:** Audited in full in [`PHASE_3B5_PASSPORT_UNIQUENESS_AUDIT.md`](PHASE_3B5_PASSPORT_UNIQUENESS_AUDIT.md) (legacy un-locked production docs, org-member `ownerUid` bug on L307, missing `organisationId` match, and swallowed conflict banner in `ResourceDetailPage.tsx`).

### `F03-6` — Public Passport Private-Event Backing (`PARTIALLY VERIFIED`)
- **Rules Inspected:** [`firebase/firestore.rules` L420–450](../../../../firebase/firestore.rules#L420-L450).
- **Verified Protection:** All creates on `publicPassports/{passportNumber}/events/{eventId}` require `existsAfter(/databases/$(database)/documents/passports/$(passportId)/events/$(eventId))` plus equality on `verificationLevel`, `eventHash`, and `eventType`, and `allow update: if false;`. Orphan event creation without a private backing event fails in **Emulator Scenario K**.
- **Finding `C-5` (`P2`):**
  1. `timestamp` and `previousEventHash` on `publicPassports/events` are **not** matched to the private backing event (`getAfter(...).data.timestamp` / `.previousEventHash`), allowing minor timeline metadata discrepancy on public create.
  2. `publicPassports/{passportNumber}` (`L380–403`) checks `passportNumber`, `publicVisibility == 'PUBLIC'`, and `verificationLevel` against the private passport, **but** does NOT validate `currentStatus`, `finalOutcome`, `condition`, or `resourceTitle` consistency — an owner can publish `currentStatus: 'RECOVERED'` publicly while the private passport stays `'REGISTERED'`.
  3. **Missing Emulator Tests:** No test attempts linking a `publicPassports/events` doc to *another org/user's* private event ID, nor modifying a public event (`updateDoc` after issuance) — `allow update: if false;` exists by inspection on L451, though untested directly in `firestore.rules.test.ts` (static test covers `allow update: if false;` on L36).
  4. *Observation on Deleting Backing Evidence:* Private `passports/{id}/events/{eventId}` has `allow update, delete: if false;` (L371), so ordinary users/owners cannot delete backing custody events. Only `isSuperAdmin()` can delete the private parent `passports/{id}` doc (`L341`) without forced cascade deletion of `publicPassports/{passportNumber}`.

### `F03-7` — Schema & Referential Integrity (`PARTIALLY VERIFIED`)
- **Rules Inspected:** `resources` create L223–245; `impactRecords` create L584–613.
- **Verified Protection:** `resources` enforces `ownershipDeclared == true`, bounded `title`/`description`, positive integer `quantity`, 2-letter `countryCode`, `lifecycleStatus == 'REGISTERED'`, and `consentAcceptedAt`. Emulator Scenario L denies malformed `resources` (`ownershipDeclared: false`) and nonexistent `passportId` on `impactRecords`.
- **Finding `C-6` (`P1` — Cross-Tenant & Cross-Resource Referential Spoofing):**
  Look at [`firebase/firestore.rules` L587–590](../../../../firebase/firestore.rules#L587-L590):
  ```
  && request.resource.data.passportId is string
  && request.resource.data.resourceId is string
  && exists(/databases/$(database)/documents/passports/$(request.resource.data.passportId))
  && exists(/databases/$(database)/documents/resources/$(request.resource.data.resourceId))
  ```
  **Exploit Scenario:** `publicPassports/{passportNumber}` intentionally exposes `passportId` publicly (`L382` whitelist). Any authenticated attacker can read a legitimate organisation's `publicPassports/{num}` document to obtain its `passportId`, create one trivial resource of their own (`res-attacker`), and create an `impactRecords` document binding their `actorUid` and `organisationId: null` to the **victim's `passportId`** (and mismatched `res-attacker`!) — because Rules check only `exists()` on both paths independently without verifying:
  1. `get(.../passports/$(passportId)).data.resourceId == request.resource.data.resourceId`, AND
  2. `canWriteOwnerOrOrg(passport.ownerUid, passport.organisationId)` (or resource ownership/org membership).
  Additionally, `resources` create L223 omits `keys().hasOnly(...)` or `estimatedWeightGrams`/`condition` validation, and `impactRecords` create L584 omits check on `estimatedWeightGrams`/`currencyCode` format.

---

## 2. Adversarial Attack Summary Table

| Scenario Tested / Inspected | Current Result | Evidence Source |
| :--- | :---: | :--- |
| Ordinary user skipping `passports` lifecycle (`REGISTERED → COLLECTED`) | **Denied** | Emulator `Scenario K` |
| Platform admin skipping `passports`/`resources` lifecycle via SDK | **Allowed** (`C-2`) | Rules L247, L319 |
| Admin jumping partner `DRAFT → VERIFIED` without `UNDER_REVIEW` | **Denied** | Emulator `Scenario M` |
| Partner self-approval (`isOrgMember`) | **Denied** | Rules L558 (inspection; Scenario M tests non-member admin) |
| Empty/whitespace-only (`"     "`) reason on partner/impact/dispute | **Allowed** (`C-1`) | Rules L565, L623, L702 |
| Rewriting `impactRecords.reviewHistory` | **Denied** | Emulator `Scenario L` |
| Forging `reviewHistory` element `reviewerUid` or order | **Allowed** (`C-3`) | Rules L624–633 |
| Public passport event without private backing event | **Denied** | Emulator `Scenario K` |
| Modifying public passport event post-issuance | **Denied** by L451 | Rules L451 + Static test (`untested in Emulator`) |
| Mismatched `publicPassports.currentStatus` vs private passport | **Allowed** (`C-5`) | Rules L380–403 |
| Attacker linking `impactRecords` to another org's `passportId` | **Allowed** (`C-6`) | Rules L589–590 |
