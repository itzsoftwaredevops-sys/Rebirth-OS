# REBIRTH OS v0.9.1 — Firestore Emulator Security Audit

**Audit Date:** 2026-12-12  
**Rules File Tested:** `firebase/firestore.rules`  
**Test Suite:** `tests/security/firestore.rules.test.ts` (`@firebase/rules-unit-testing@^4.0.0`, `vitest.rules.config.ts`)  
**Execution Command:** `npm run test:rules` (`firebase emulators:exec --only firestore "npx vitest run --config vitest.rules.config.ts"`)

---

## 1. Execution Status & Environment Blocker

- **TypeScript Compilation (`npm run typecheck`):** **PASSED** (exit code `0`; `tests/security/firestore.rules.test.ts` compiles cleanly).
- **Live Emulator Execution (`npm run test:rules`):** **BLOCKED (Exit Code 1 — Not Executed Against Running Emulator)**
- **Exact Error Observed:**
  ```text
  Error: Could not spawn `java -version`. Please make sure Java is installed and on your system PATH.
  ```
- **Supported Runtime Requirement:** Firebase CLI `15.38.0` Cloud Firestore Emulator requires **Java 21+** (JDK 21 LTS recommended) on `PATH`.

---

## 2. Java 21+ Installation Instructions (Operator Action)

### Windows (PowerShell)
```powershell
winget install EclipseAdoptium.Temurin.21.JDK
# Open a new terminal, verify Java is on PATH, then run emulator tests:
java -version
npm run test:rules
```

### macOS (Homebrew)
```bash
brew install openjdk@21
sudo ln -sfn "$(brew --prefix)/opt/openjdk@21/libexec/openjdk.jdk" /Library/Java/JavaVirtualMachines/openjdk-21.jdk
java -version
npm run test:rules
```

### Linux (Debian / Ubuntu)
```bash
sudo apt-get update && sudo apt-get install -y openjdk-21-jdk
java -version
npm run test:rules
```

---

## 3. Emulator Security Test Matrix (Scenarios A–I)

All 12 test cases across Scenarios A–I are implemented against the real `firebase/firestore.rules` in `tests/security/firestore.rules.test.ts` and are **pending Java 21 runtime execution**:

| Scenario | Test Case Description | Expected Outcome | Actual Status | Rule / Test Reference |
| :--- | :--- | :--- | :---: | :--- |
| **A.1** | Unauthenticated private reads (`users`, `resources`, `auditLogs`) & writes denied | `assertFails` | `PENDING_JAVA_RUNTIME` | `firestore.rules` L73, L141, L330; `firestore.rules.test.ts` |
| **A.2** | `SUSPENDED` and `DELETION_REQUESTED` users blocked from protected writes | `assertFails` | `PENDING_JAVA_RUNTIME` | `isActiveUser()` (`firestore.rules` L15–19) |
| **B.1** | Org B cannot read or modify Org A `organisations`, `resources`, `passports`, or `auditLogs` | `assertFails` | `PENDING_JAVA_RUNTIME` | `isOrgMember()`, `isOwnerOrOrgMember()` |
| **B.2** | `collectionGroup('members')` succeeds for own `uid` and fails for other `uid` | `assertSucceeds` / `assertFails` | `PENDING_JAVA_RUNTIME` | `match /{path=**}/members/{memberUid}` |
| **C.1** | Ordinary user cannot self-assign `platformRole != 'USER'`, mutate `platformRole`, or edit another user | `assertFails` (create `'USER'` succeeds) | `PENDING_JAVA_RUNTIME` | `match /users/{uid}` |
| **C.2** | `PLATFORM_ADMIN` cannot promote to `SUPER_ADMIN` (can moderate `status`); `SUPER_ADMIN` can change `platformRole` | `assertFails` / `assertSucceeds` | `PENDING_JAVA_RUNTIME` | `isSuperAdmin()` vs `isPlatformAdmin()` |
| **C.3** | `ORGANIZATION_ADMIN` cannot assign `SUPER_ADMIN` or `PLATFORM_ADMIN` in `organisations/{orgId}/members` | `assertFails` | `PENDING_JAVA_RUNTIME` | `match /members/{memberUid}` |
| **D.1** | Unauth denied raw `passports` + `events` + `collectionGroup('events')`; unauth `get` allowed on `publicPassports/{num}` | `assertFails` / `assertSucceeds` | `PENDING_JAVA_RUNTIME` | `match /passports/{passportId}`, `match /publicPassports/{passportNumber}` |
| **D.2** | Disallowed PII fields (`ownerUid`) rejected on `publicPassports` write | `assertFails` | `PENDING_JAVA_RUNTIME` | `request.resource.data.keys().hasOnly(...)` |
| **E.1** | Only `isPartnerMember` can create `ATTESTED` events; only `isPlatformAdmin` can create `INDEPENDENTLY_VERIFIED`; events are immutable | `assertFails` / `assertSucceeds` | `PENDING_JAVA_RUNTIME` | `isPartnerMember()`, `allow update, delete: if false` |
| **F.1** | Self-transactions, `DRAFT`/missing listings, negative amounts, and buyer `COMPLETED` updates rejected; seller completion succeeds | `assertFails` / `assertSucceeds` | `PENDING_JAVA_RUNTIME` | `match /transactions/{transactionId}` |
| **G.1** | Forged `actorUid`/cross-org `auditLogs`, `auditLogs` mutation/delete, and arbitrary-recipient or non-`read` `notifications` rejected | `assertFails` (`read: true` succeeds) | `PENDING_JAVA_RUNTIME` | `match /auditLogs/{logId}`, `match /notifications/{notificationId}` |
| **H.1** | Short/invalid `supportTickets` rejected; `invitations` require `email_verified: true` and restrict invitee updates to `status` | `assertFails` / `assertSucceeds` | `PENDING_JAVA_RUNTIME` | `match /supportTickets/{ticketId}`, `match /invitations/{invitationId}` |
| **I.1** | `ownerUid`, `sellerUid`, `organisationId`, and `passportNumber` remain immutable on update | `assertFails` | `PENDING_JAVA_RUNTIME` | `resources`, `listings`, `passports` update rules |

---

## 4. Commercially Verified Complementary Evidence (Non-Emulator)

- **Static Rules & Index Invariant Suite (`tests/unit/firestoreRulesStatic.test.ts`):** **PASSED (6/6)** in Vitest.
- **Live Production Unauthenticated REST Probes (`rebirth-os`):** Previously verified HTTP `403 DENIED` across all 14 private collections and `publicPassports` collection listing, and HTTP `404` on non-existent single-document `publicPassports` lookup.
- **Note:** Static tests and unauthenticated REST probes do **not** replace full authenticated emulator execution of `npm run test:rules` once Java 21+ is installed.
