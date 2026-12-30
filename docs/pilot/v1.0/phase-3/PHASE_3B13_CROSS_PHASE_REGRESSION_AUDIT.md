# Phase 3B.13 — Cross-Phase Regression Audit

**Mode:** Strict Independent Audit (Read-Only) · **HEAD:** `138c5c5` · **Live Production:** `2feb021` (unchanged)

## 1. Cross-Phase Controls Re-Verified

| Control / Phase | Verification Source | Observed Status |
| :--- | :--- | :---: |
| **Phase 2.5 F-01** (Support `privateNotes` isolation, zero parent `internalNotes`) | `firestore.rules.test.ts` Scenario M + `supportNotesMigration.test.ts` (3 tests) | **PASS** |
| **Phase 2.5 F-02** (Atomic passport issuance, custody, visibility, admin verification) | `firestore.rules.test.ts` Scenario K + `passportAtomic.test.ts` (13 tests) | **PASS** |
| **Phase 3B.6 C-4** (Passport ownership & atomic lock uniqueness) | `firestore.rules.test.ts` Scenario K + `expandContractCompatibility.test.ts` | **PASS** |
| **Phase 3B.6 C-6** (Cross-tenant `impactRecords` reference enforcement) | `firestore.rules.test.ts` Scenario L (`imp-xtenant-1..4` denied) | **PASS** |
| **Phase 3B.6 B-1..B-4** (Policy acceptance immutability & server timestamp binding) | `firestore.rules.test.ts` Scenario N + `authService.test.ts` (6 tests) | **PASS** |
| **Phase 3B.7 / 3B.8 ADV-1..ADV-7** (Verified passport immutability, forbidden initial states, evidence/weight approval locks) | `firestore.rules.test.ts` Scenarios K, L, N, O + `firestoreRulesStatic.test.ts` (6 tests) | **PASS** |
| **Phase 3B.10 Scanner & Guardrails** (Bounded pagination, repeated-cursor abort, stage separation) | `passportLockInventoryScanner.test.ts` (9 tests) + `deployPreflight.test.ts` (12 tests) + `expandContractCompatibility.test.ts` | **PASS** |
| **Phase 3B.10 Error Sanitisation & Impact Eligibility / CSV Consistency** | `publicPrivacy.test.ts` (7 tests) + `impact.test.ts` (11 tests) | **PASS** |

No previously established security property was weakened by Phase 3B.12.

## 2. Preserved Open Finding — `AUD-3B11-7` (P3)
- **Status:** **`OPEN`** (explicitly outside Phase 3B.12 scope; preserved unaltered).
- **Verified Code State:** [`src/domain/impact.ts`](../../../../src/domain/impact.ts) still counts `REJECTED` records with invalid whitespace `resourceId` in `rejectedRecordCount` while excluding them from `approvedOutcomeCount` and Net CSV exports (`isNetEligibleImpactRecord()` enforces `isValidCanonicalResourceId()`).
- **Deployment Gate Impact:** Does **not** block technical deployment (P3 reporting counter nuance only; Net verified impact totals and CSV exports remain unaffected). Carry forward to the next remediation phase.
