# Phase 3B.12 — Final Remediation Report

**Mode:** LOCAL REMEDIATION ONLY · **Branch:** `main` · **HEAD:** `138c5c5747fe3b35d01a30861aba945d3dd9d3a3` · **Live production:** `2feb021b41c02c3e832112eb8378da95ab65c7e8` (unchanged)

## 1. Finding status

| Finding | Sev. | Remediation summary | Report | Status |
| :--- | :---: | :--- | :--- | :--- |
| `AUD-3B11-2` | P1 | Canonical fail-closed `validateInventoryReportForPreflight()`; corrected Stage D marker detection | [Backfill preflight](PHASE_3B12_BACKFILL_PREFLIGHT_FAIL_CLOSED_REMEDIATION.md) | FIXED LOCALLY |
| `AUD-3B11-1` | P1/P2 | Narrow Stage A legacy branch for `2feb021` impact review; Stage A event `list` bridge | [Stage A compatibility](PHASE_3B12_STAGE_A_LEGACY_COMPATIBILITY_REMEDIATION.md) | FIXED LOCALLY |
| `AUD-3B11-3` | P2 | Rollback state machine, strict CLI parser, protected emit-config destination | [Rollback & CLI](PHASE_3B12_ROLLBACK_STATE_MACHINE_AND_CLI_HARDENING.md) | FIXED LOCALLY |
| `AUD-3B11-5` | P2 | Immutable `reviewEvents` with `request.time`; anti-replay; strict 5-key history entry | [Impact review integrity](PHASE_3B12_IMPACT_REVIEW_HISTORY_INTEGRITY_REMEDIATION.md) | FIXED LOCALLY |
| `AUD-3B11-6` | P2 | Backed-event `allow get`, Stage D admin-only `list`, `publicEventIds`, expanded URL/URI patterns | [Public event & URL privacy](PHASE_3B12_PUBLIC_EVENT_AND_URL_PRIVACY_REMEDIATION.md) | FIXED LOCALLY |
| `AUD-3B11-4` | P3 | Accurate diagnostic counters; cross-resource backfill exclusion | [Migration diagnostics](PHASE_3B12_MIGRATION_DIAGNOSTIC_REMEDIATION.md) | FIXED LOCALLY |
| `AUD-3B11-7` | P3 | Not in the Phase 3B.12 scope | — | OPEN |

"FIXED LOCALLY" means the fix is pending independent Phase 3B.13 verification.

## 2. Verification summary
Typecheck exit 0; unit tests 113/113 passed; build exit 0; `npm audit --omit=dev` found 0 vulnerabilities; Emulator rules suite 28/28 passed. Details are in [`PHASE_3B12_TEST_ASSURANCE_REPORT.md`](PHASE_3B12_TEST_ASSURANCE_REPORT.md).

## 3. Disclosed behaviour and test-expectation changes
1. **Passport locks:** a passport already referenced by another resource's lock is no longer backfilled. The Phase 3B.10 test expectation changed from `['res-two']` to `[]`.
2. **Public titles:** the 3B.12 sanitizer assertion was aligned to the pre-existing collapsing of adjacent `[REDACTED]` tokens.
3. **Stage D public timeline:** public event collections are not listable. Legacy projections without `publicEventIds` will show no timeline under Stage D until they are republished; republishing is a production data operation that needs separate approval.

## 4. Deployment prerequisites (not executed)
- Clean, committed working tree. Preflight currently blocks: 41 dirty paths.
- Required order: `STAGE_A_RULES` → `STAGE_B_HOSTING` → `STAGE_C_READ_ONLY_INVENTORY` → (optional) `STAGE_C_AUTHORISED_BACKFILL` → `STAGE_D_STRICT_RULES`. Each stage needs explicit operator approval.
- Phase 3B.13 independent verification of this remediation.

## 5. Boundary confirmation
No commits, pushes, Firebase deployments, production Firestore reads/writes/scans/migrations, App Check changes, `.env.local` edits or Blaze upgrade were made. Historical Phase 3A–3B.11 reports were not modified. Only a Phase 3B.12 addendum was appended to the master gap register.

## 6. Classifications
- **Local engineering remediation:** **COMPLETE**
- **Technical deployment readiness:** **B — CONDITIONALLY READY** (pending Phase 3B.13 independent verification and a clean, committed tree)
- **Physical pilot readiness:** **C — NOT READY FOR PHYSICAL PILOT**
