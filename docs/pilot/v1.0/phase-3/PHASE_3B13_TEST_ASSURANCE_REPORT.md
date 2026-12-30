# Phase 3B.13 — Independent Test Assurance Report

**Mode:** Strict Independent Audit (Read-Only) · **Branch:** `main` · **HEAD:** `138c5c5747fe3b35d01a30861aba945d3dd9d3a3` · **Live Production:** `2feb021b41c02c3e832112eb8378da95ab65c7e8`
**Run Date (Local):** 2026-12-14

## 1. Required Repository Verification Commands

| Command | Mode / Backing | Result | Duration | Exit |
| :--- | :--- | :--- | :---: | :---: |
| `npm run typecheck` | Static TypeScript (`tsc --noEmit`) | Clean | — | `0` |
| `npm run test` | Vitest unit/component (mocked Firebase where applicable) | **19/19 files, 113/113 tests passed** | `19.09s` | `0` |
| `npm run build` | `tsc -b && vite build` (`2337` modules; pre-existing Zod `@__PURE__` Rollup comment notices only) | `✓ built in 9.64s` | `9.64s` | `0` |
| `npm audit --omit=dev` | Production dependency audit | `found 0 vulnerabilities` | — | `0` |
| `npm run test:rules` | **Real Firestore Emulator** (`openjdk 21.0.13.1 LTS`) | **2/2 files, 28/28 tests passed** (`firestore.rules.test.ts`: 23; `expandContractCompatibility.test.ts`: 5) | `33.27s` | `0` |

## 2. Independent Phase 3B.13 Adversarial Probes (Scratch-Only, Zero Repo Edits)

| Probe Script | Backing | Summary |
| :--- | :--- | :--- |
| `probe_preflight.mjs` (122 assertions) | Direct ESM import of `scripts/deploy-preflight-core.mjs` + real `firebase.json` + Stage A/D/`2feb021` rules | **118/122 passed; 4 failed** (all 4 in `detectRulesStageMarkers()`: truncated Stage D, mixed A+D, permissive non-REBIRTH file, Stage D + catch-all — logged as `AUD-3B13-1`; 3 provenance probes characterised as `AUD-3B13-4`). |
| `probe_planner.mjs` (7 scenarios) | Bundled `src/domain/passportLockMigration.ts` | Confirmed fail-closed cross-resource exclusion, empty vs conflicted distinction, determinism (`true`), incomplete rejection, missing/malformed quarantine; identified P3 per-resource quarantine omission (`AUD-3B13-3`). |
| `probe_emulator_3b13.mjs` (11 assertions) | **Real Firestore Emulator** (`firebase emulators:exec --only firestore`) | Confirmed exact `2feb021` 2-doc `writeBatch` ALLOWED on Stage A (1st & 2nd review) and DENIED on Stage D; legacy branch attacks DENIED; Stage D legacy `publicPassports` timeline DENIED (`permission-denied`) and non-admin owner `togglePassportVisibility()` `getDocs` DENIED (`AUD-3B13-2`). |

## 3. Comparison Against Phase 3B.12 Completion Report
- All reported command exit codes and test counts (`19/19` unit files, `113/113` unit tests, `2/2` rules files, `28/28` Emulator tests, `0` prod audit vulnerabilities) **match** independent Phase 3B.13 re-execution.
- **Discrepancy / Omission Identified:** Phase 3B.12's report did not identify `AUD-3B13-1` (stage-marker false positives on partial/mixed/permissive files) or the two client lifecycle bugs in `appendCustodyEvent()` and `togglePassportVisibility()` (`AUD-3B13-2`).

## 4. Not Tested / Not Verified (By Audit Restriction)
- Live production Firestore reads, writes, scans, migrations, and passport republishing (**NOT VERIFIED** — prohibited).
- Live production Hosting / Rules deployment and App Check enforcement (**NOT VERIFIED** — prohibited).
- Authenticated browser E2E against the undeployed local build (**NOT VERIFIED** — undeployed).
