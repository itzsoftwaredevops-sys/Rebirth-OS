# Phase 3B.12 — Test Assurance Report

**Mode:** Local only · **Branch:** `main` · **HEAD:** `138c5c5747fe3b35d01a30861aba945d3dd9d3a3` · **Live production:** `2feb021` (unchanged)
**Run date (local):** 2026-12-12

All results below come from the final runs, made after the last source/test edit.

## 1. Command results

| Command | Result | Exit |
| :--- | :--- | :---: |
| `npm run typecheck` | `tsc --noEmit` clean | 0 |
| `npm run test` | Test Files 19 passed (19); Tests 113 passed (113) | 0 |
| `npm run build` | `✓ built in 9.51s` | 0 |
| `npm audit --omit=dev` | `found 0 vulnerabilities` | 0 |
| `java -version` | `openjdk version "21.0.13.1" 2026-11-17 LTS` (Temurin) | — |
| `npm run test:rules` | Test Files 2 passed (2); Tests 28 passed (28): `firestore.rules.test.ts` 23 tests, `expandContractCompatibility.test.ts` 5 tests | 0 |

The build printed the pre-existing Rollup notices about Zod comment annotations. These are warnings only.

## 2. Preflight CLI dry-runs (no deployment)

| Scenario | Outcome | Exit |
| :--- | :--- | :---: |
| Unknown flag `--unknown` | BLOCKED (FAIL-CLOSED) 4/9 | 1 |
| `--emit-config firebase.json` | BLOCKED 7/11 — protected path refused | 1 |
| Valid Stage A args, dirty tree | 9/10 — only "Working tree clean" fails (41 dirty paths) | 1 |

## 3. Failures found during Phase 3B.12 and how they were resolved

| Run | Failure | Root cause | Resolution |
| :--- | :--- | :--- | :--- |
| 1 | `publicPrivacy` — `www . evil.ng` not detected | `www` regex did not allow whitespace after the dot | `\bwww\s*\.\s*\S+` in `privacy.ts` |
| 1 | `passportLockInventoryScanner` — cross-resource target queued for backfill | Passport already referenced by another resource's lock was not excluded | `resourcesAffectedByCrossResourceLockMismatch` exclusion |
| 1 | `deployPreflight` — valid Stage D inventory rejected | `detectRulesStageMarkers` substring matched `preservesOriginalTermsAcceptedAt()` in both files | Regex anchored to `allow create:` OR-branch |
| 2 | `publicPrivacy` — expected two `[REDACTED]` tokens | Pre-existing sanitizer collapses adjacent redactions | Test expectation corrected (both URLs still removed) |
| 2 | `passportLockInventoryScanner` 3B.10 test expected `['res-two']` | Conflicts with the fail-closed rule (would create a second lock for one passport) | Test expectation changed to `[]` (disclosed) |

No security rule was weakened to make a test pass.

## 4. Not tested
- **Production:** no production reads, writes, scans, migrations or deployments were performed, as prohibited by the Phase 3B.12 scope.
- **Browser E2E:** no authenticated browser E2E was run against the new client code. The code is local only and undeployed.
- **Production inventory scanner:** not invoked.
