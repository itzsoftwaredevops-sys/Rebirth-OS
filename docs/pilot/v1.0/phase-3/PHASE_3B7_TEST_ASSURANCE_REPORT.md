# REBIRTH OS — Phase 3B.7: Independent Test Assurance Report

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Environment:** Windows PowerShell + Eclipse Temurin OpenJDK `21.0.13.1` + Firebase Firestore Emulator (`v11.10.0` SDK)

---

## 1. Fresh Reproducibility Runs Observed During Phase 3B.7

| Command | Fresh Execution Result | Duration / Scope | Exit Code |
| :--- | :--- | :--- | :---: |
| `npm run typecheck` (`tsc --noEmit`) | **PASSED** | Zero TS errors | **`0`** |
| `npm run test` (`vitest run`) | **PASSED** | **`17` files, `84/84` tests passed** (`16.17s`) | **`0`** |
| `npm run test:rules` (`firebase emulators:exec --only firestore "npx vitest run --config vitest.rules.config.ts"`) | **PASSED** | **`2` files, `24/24` tests passed** (`39.96s`; `firestore.rules.test.ts` `21/21`, `expandContractCompatibility.test.ts` `3/3`) | **`0`** |
| `npm run build` (`tsc -b && vite build`) | **PASSED** | `2337 modules transformed`, built in `23.38s` | **`0`** |
| `npm audit --omit=dev` | **PASSED** | **`found 0 vulnerabilities`** | **`0`** |

---

## 2. Classification of Existing Tests (Real Emulator vs Mocked vs Pure Logic)

### A. Real Firebase Firestore Emulator Evaluation (`2` files · `24` tests)
- [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts) (`21` tests — Scenarios A–N against actual [`firebase/firestore.rules`](../../../../firebase/firestore.rules)).
- [`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts) (`3` tests — against actual Stage A Expand Rules, [`firebase/firestore.rules`](../../../../firebase/firestore.rules), and `git show 2feb021:firebase/firestore.rules`).

### B. Mocked Firebase SDK Service / UI Tests (`9` files)
*(Verify client TypeScript orchestration & payload construction ONLY — prove zero Firestore Rules enforcement!)*
- [`authService.test.ts`](../../../../tests/unit/authService.test.ts) (`6` tests), [`passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts) (`9` tests), [`impact.test.ts`](../../../../tests/unit/impact.test.ts) (service section: `3` of `9` tests), [`cohortMetrics.test.ts`](../../../../tests/unit/cohortMetrics.test.ts) (`2` tests), [`interviewRegister.test.ts`](../../../../tests/unit/interviewRegister.test.ts) (`3` tests), [`supportNotesMigration.test.ts`](../../../../tests/unit/supportNotesMigration.test.ts) (`3` tests), [`routeGuards.test.tsx`](../../../../tests/unit/routeGuards.test.tsx) (`6` tests), [`passportProjection.test.tsx`](../../../../tests/unit/passportProjection.test.tsx) (`2` tests), [`appCheckConfig.test.ts`](../../../../tests/unit/appCheckConfig.test.ts) (`4` tests).

### C. Pure Deterministic Domain / Regex / Static Tests (`8` files + domain part of `impact.test.ts`)
- [`impact.test.ts`](../../../../tests/unit/impact.test.ts) (domain & CSV section: `6` of `9` tests), [`publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts) (`5` tests), [`validation.test.ts`](../../../../tests/unit/validation.test.ts) (`7` tests), [`currency.test.ts`](../../../../tests/unit/currency.test.ts) (`4` tests), [`passport.test.ts`](../../../../tests/unit/passport.test.ts) (`3` tests), [`lifecycle.test.ts`](../../../../tests/unit/lifecycle.test.ts) (`7` tests), [`assessment.test.ts`](../../../../tests/unit/assessment.test.ts) (`5` tests), [`matching.test.ts`](../../../../tests/unit/matching.test.ts) (`3` tests), [`firestoreRulesStatic.test.ts`](../../../../tests/unit/firestoreRulesStatic.test.ts) (`6` tests — string assertions only).

---

## 3. Weak Assertions, False-Positive Proofs & Missing Coverage

1. **False-Positive Timestamp Assertion ([`firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts#L1320-L1329)):** Calls `setDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-1'), ...)` when `ev-1` **already exists**, triggering `allow update: if false;` rather than actually testing `allow create` `timestamp` parity on a brand-new event!
2. **Compound Assertion Masking Standalone Lifecycle Check ([`firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts#L1306-L1311)):** Combines `currentStatus: 'RECOVERED'` AND `ownerUid: 'ordinary-user'` in one `updateDoc`. *(Note: Phase 3B.7 probe `P8` independently verified that standalone `currentStatus: 'RECOVERED'` is also `DENIED` at L355.)*
3. **Minimal Legacy Payload in Test 1 ([`expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts#L79-L88)):** Test 1 writes a single `passports` doc omitting `events`, `publicPassports`, `publicPassports/events`, and `auditLogs`. *(Phase 3B.7 probe `P10` verified the full 5-doc `2feb021` `writeBatch` succeeds under Stage A.)*
4. **Non-Canonical Field Names in Test 3 ([`expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts#L343-L350)):** Uses `participantAlias` and `summary` on `stakeholderInterviews`, which happened to hit missing collection on `2feb021` rules but do not match the canonical `referenceId` / `keyFindingsSummary` schema.
5. **Untested Attack Paths Identified by Phase 3B.7:** Zero automated Emulator regression tests currently cover `ADV-1`..`ADV-7` (`P1`–`P7`, `P9`) or Rollback (`Stage D -> Stage A`), and zero unit tests currently cover `DOM_P3`–`DOM_P8` (`planPassportLockBackfill` locked duplicates/order/malformed, DMS lowercase GPS, GPS in titles, raw index URL errors, and `ATTESTED` `APPROVED` vs `PENDING_REVIEW` divergence).
6. **Live Production E2E Not Run:** Intentionally excluded in read-only local audit mode.
