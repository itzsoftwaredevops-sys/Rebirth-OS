# REBIRTH OS — Pilot Operations v1.0: Phase 2.5 Firestore Security Audit

**Target File:** [`firebase/firestore.rules`](file:///c:/Users/HP/Rebirth-OS/firebase/firestore.rules) (`591` lines)  
**Comparison Baseline:** `cb89110` / `0ca48f7` → `fc3b21c`  
**Audit Method:** Complete line-by-line inspection of all helper functions, match blocks, `getAfter()`/`existsAfter()` predicates, client-boundary assumptions, and execution of the 18-scenario Emulator rules suite (`npm run test:rules`).

---

## 1. Security Findings Register (Firestore Layer)

| Finding ID | Severity | Description & Affected File/Lines | Exploitation / Failure Scenario | Recommended Action | Remediation Status (`2026-12-12T10:12Z`) |
| :---: | :---: | :--- | :--- | :--- | :---: |
| **`F-01`** | **P1 (High)** | **Admin-only `supportTickets.internalNotes` readable by ticket submitter.** Originally written on `supportTickets/{ticketId}` (`src/services/adminService.ts`) while L547–548 allowed ticket owner document reads. | Ticket submitter could read raw Firestore response via DevTools or `getDoc()`. | Move `internalNotes` into `supportTickets/{ticketId}/privateNotes/{noteId}` (`allow read, write: if isPlatformAdmin();`) and disallow `internalNotes` on `supportTickets` update. | **CLOSED** (`firebase/firestore.rules` L557–563, `adminService.ts`, Emulator Scenario `M` **PASS**) |
| **`F-02c`** | **P1 (High)** | **`togglePassportVisibility` `PRIVATE → PUBLIC` blocked on `allow get` (L307) & non-partner event copy, plus `PUBLIC → PRIVATE` subcollection orphans.** | Real Emulator test (`task-1415`) caught L307 denying `tx.get` on non-existent public events while parent `publicPassports/{num}` is absent, and L325 blocking non-partner owners from re-publishing `ATTESTED` events. | Set `allow get: if resource == null \|\| exists(...)`, allow authorized exact-match copy from committed private events, and allow owner-scoped `delete` on `publicPassports/{num}/events` during `PUBLIC → PRIVATE`. | **CLOSED** (`firebase/firestore.rules` L306–363, `passportService.ts`, Emulator Scenario `K` **PASS**) |
| **`F-03`** | **P2 (Med)** | **Partial rules-vs-service parity gaps:** (1) `listings` `HAZARDOUS_DAMAGED` DB ban; (2) `passports` lifecycle jump rules; (3) `partners` skip `UNDER_REVIEW` / empty `statusReason`; (4) `impactRecords.reviewHistory` admin rewrite; (5) 1:1 `resources/{id}` passport lock. | Direct SDK client could bypass service-layer checks for items `(2)`–`(5)`. Item `(1)` was resolved during Phase 2.5 remediation (`HAZARDOUS_DAMAGED` blocked on `listings` create & update in `firebase/firestore.rules`, Emulator Scenario `F`). | Item `(1)` **CLOSED**; items `(2)`–`(5)` tracked as non-blocking Phase 3 hardening (`F-03`). | **PARTIALLY CLOSED** (`listings` fixed; `(2)-(5)` tracked) |

---

## 2. Detailed Rules Audit by Control Domain

### 2.1 Helper Functions & Authentication (`firebase/firestore.rules` L7–75)
- `isSignedIn()`, `isActiveUser()`, `isSuperAdmin()`, `isPlatformAdmin()` require an existing `/users/{uid}` document with `status == 'ACTIVE'`. `SUSPENDED` and `DELETION_REQUESTED` users are denied protected writes globally.
- **Query Short-Circuiting:** Collection read rules place `isPlatformAdmin()` first (e.g., `organisations` L118, `resources` via `isOwnerOrOrgMember` L63, `listings` L341, `transactions` L369, `partners` L410, `disputes` L511, `supportTickets` L547, `auditLogs` L555), avoiding per-document `get()` evaluation failures on admin queries.

### 2.2 Privilege Escalation & Role Boundaries (L79–161)
- `/users/{uid}` `create` (L89–93): forces `platformRole == 'USER'` and `status == 'ACTIVE'`.
- `/users/{uid}` `update` (L96–111): only `isSuperAdmin()` may alter `platformRole`. `PLATFORM_ADMIN` may moderate `status`, and account owners may only change `status` to `'DELETION_REQUESTED'`.
- `/organisations/{orgId}/members/{memberUid}` (L137–158): org admins are blocked from creating or promoting `SUPER_ADMIN` or `PLATFORM_ADMIN`. Note that self-approval of `partners` is prevented by `!isOrgMember(resource.data.organisationId)` (L426).

### 2.3 Atomic Passport `getAfter()` / `existsAfter()` Rules (`L199–337`)
- **`passports/{passportId}/events/{eventId}` (`create`, L242–260):** Uses `getAfter(/databases/$(database)/documents/passports/$(passportId)).data` to authorise both `writeBatch` genesis issuance (where parent `passports/{id}` is created in the same batch) and `runTransaction` updates.
  - Authorizes `actorUid == request.auth.uid`, active owner/non-AUDITOR org member (or `isPlatformAdmin()`), `RECORDED` universally, and `ATTESTED` strictly to `isPartnerMember(orgId)` or `isPlatformAdmin()`. `INDEPENDENTLY_VERIFIED` remains restricted to `isPlatformAdmin()`.
- **`publicPassports/{passportNumber}` (`create, update`, L271–295):**
  - Strictly enforces exact field whitelist (`hasOnly` 12 keys: `passportId`, `passportNumber`, `resourceTitle`, `categoryId`, `manufacturer`, `model`, `condition`, `currentStatus`, `verificationLevel`, `finalOutcome`, `createdAt`, `updatedAt`). `ownerUid`, `organisationId`, `currentCustodianId`, `latestEventHash`, `email`, and `notes` are disallowed.
  - Uses `existsAfter` + `getAfter` to ensure parent `passports/{passportId}` exists with `publicVisibility == 'PUBLIC'`, matching `passportNumber`, matching `verificationLevel`, and valid writer authorization (`canWriteOwnerOrOrg`).
  - `allow list: if false;` (L269) blocks public collection enumeration.
- **`publicPassports/{passportNumber}/events/{eventId}` (`create`, L309–334):**
  - Strictly enforces 7-key whitelist (`eventType`, `timestamp`, `location`, `verificationLevel`, `eventHash`, `previousEventHash`, `schemaVersion`). Excludes `actorUid`, `evidenceReference`, `notes`, `organisationId`, and custodian IDs.
  - Chains two `getAfter()` lookups (`publicPassports` → `passports`) to verify writer authorization and `verificationLevel` tier.
  - **Call Budget Assessment:** On a single `writeBatch` creating `passports` (0 `getAfter`), `passports/events` (1 `getAfter` + helper `get` calls), `publicPassports` (1 `existsAfter` + 4 `getAfter` — deduplicated per document path to **1 distinct `getAfter` lookup** on `passports/{id}` + `user`/`member` gets), `publicPassports/events` (1 `existsAfter` on `publicPassports`, 1 `existsAfter` + `getAfter` on `passports`), and `auditLogs` (only `user`/`member` gets), Firestore evaluates `<= 4` distinct document references via `get`/`getAfter`/`exists`/`existsAfter`, well below the 20-call batch/transaction limit — **however**, Scenario `K` only tested 4 docs (omitting `auditLogs` and omitting `runTransaction`), driving Finding `F-02b`.

### 2.4 Marketplace, Impact Records, Partners, Disputes & Audit Logs
- **Marketplace (`L340–406`):** Enforces seller ownership/non-self-transaction (`buyerUid != sellerUid`), listing `PUBLISHED` existence via `get()`, seller/org integrity, integer non-negative amounts, and prevents buyers from marking transactions `COMPLETED` (`L401`).
- **Partners (`L409–438`):** `allow read` exposes `VERIFIED` partners publicly/to signed-in users and non-verified records only to `isPlatformAdmin()` or `isOrgMember(orgId)`. Admins cannot verify a partner org where `isOrgMember(resource.data.organisationId)` is true (`L426`). Org admins can only create `['DRAFT', 'SUBMITTED', 'PENDING']` with `verificationExpiresAt == null`, and can only update `['DRAFT', 'REJECTED', 'EXPIRED']` → `['DRAFT', 'SUBMITTED']` without changing `verificationExpiresAt`.
- **Impact Records (`L441–477`):** `create` locks `verifiedWeightGrams == null`, `reviewStatus` absent or `'PENDING_REVIEW'`, and `reviewedByUid` absent or `null`. `update` restricts modifications to `isPlatformAdmin()`, enforces immutable `actorUid`, `resourceId`, `passportId`, `createdAt`, and blocks self-approval (`L470–474`: `request.auth.uid != resource.data.actorUid` when setting `APPROVED` or `INDEPENDENTLY_VERIFIED`).
- **Disputes (`L510–527`):** `read` allows `isPlatformAdmin()`, `reporterUid`, or `isOrgMember(orgId)`. `create` locks initial status to `'OPEN'`. `update` is `isPlatformAdmin()` only.
- **Support Tickets (`L529–551`):** Public `create` validates field whitelist (8 keys), `'OPEN'` status, and string length constraints. `update` is `isPlatformAdmin()` only. **Read exposes all fields of `supportTickets/{ticketId}` to the submitter (`L547–548`), causing Finding `F-01`.**
- **Audit Logs (`L554–567`):** `allow update, delete: if false;` enforces append-only immutability across all roles including `SUPER_ADMIN`.
