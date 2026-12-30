# REBIRTH OS — Phase 3B.7: Final Independent Security & Deployment Readiness Report

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Repository / Branch / `HEAD`:** `<repo-root>` · `main` · `138c5c5747fe3b35d01a30861aba945d3dd9d3a3` (`138c5c5`)  
**Live Production Baseline:** `2feb021b41c02c3e832112eb8378da95ab65c7e8` (`https://rebirth-os.web.app`, Spark `$0/month`) — **UNTOUCHED**

---

## 1. Authoritative Readiness Classifications

### A. Technical Deployment Readiness Classification: **`B — CONDITIONALLY READY`**

**Why `A — READY FOR CONTROLLED DEPLOYMENT` is Withheld:**
While the core Phase 3B.6 architectural remediations work cleanly (`C-4` active org-member issuance + atomic `runTransaction` contention lock, `C-6` cross-tenant `impactRecords` binding, `B-1` atomic registration acceptance, `E-1` Net CSV filtering, `C-2` standalone admin lifecycle guard, and `H-1` Stage A Expand compatibility & rollback), independent adversarial probing reproduced specific residual technical defects that require a targeted Phase 3B.8 patch before production rollout:
1. **`ADV-5` (`F04-5` Event/Public Lock Gap — P1/P2):** Non-admin owners can still append private+public custody events (`P5`) and delete public projections/events (`P9`) on `INDEPENDENTLY_VERIFIED` passports.
2. **`ADV-1` & `ADV-2` (`LEG-03` Terms Backdating & Replay — P1/P2):** Legacy `2feb021` users without `termsAcceptedAt` can self-write a backdated `termsAcceptedAt` string (`P1`), and active users can replay old `REACCEPTANCE` docs to stamp a new `latestPolicyAcceptedAt` (`P2`).
3. **`DOM_P6`, `DOM_P7`, `DOM_P7b` (`planPassportLockBackfill()` — P1 Pre-Migration Gate):** Using `ReadonlySet<string>` instead of `ReadonlyMap<resourceId, passportId>` blinds Stage C migration planning to already-locked duplicates/mismatches (`DOM_P6`), sorting is unstable (`DOM_P7`), and malformed records are scheduled into `readyToBackfill` (`DOM_P7b`).
4. **Additional Direct-SDK & Privacy Polish (`P2`/`P3`):** `ADV-4` (new passports created directly at `RECOVERED`), `ADV-6` (multiline/\n `@`/phone/`manufacturer` bypass on `publicPassports`), `ADV-7a/b` (`impactRecords` clearing `evidenceReference` on approve & admin pre-verified unweighed create), `DOM_P3`–`P5` (lowercase DMS regex, GPS/streets in titles, unmasked index console URL in `sanitizeFirestoreError`), and `DOM_P8` (`aggregateImpactRecords` `APPROVED` vs `PENDING_REVIEW` ranking).

### B. Physical Pilot Operations Readiness Classification: **`C — NOT READY FOR PHYSICAL PILOT`**
External non-code gates remain **OPEN**:
- **`LEG-01` (P0):** Nigerian legal counsel / DPCO NDPA 2023 & GAID 2025 review.
- **`LEG-02` (P0):** Approved & deployed final Terms of Service & Privacy Policy (current pages are `DRAFT — NOT LEGALLY APPROVED`).
- **`PAR-01` (P0):** Offline CAC, NESREA/JISEPA permit & premises inspection of recovery partners (`0` approved).
- **`GOV-01`, `LEG-04`, `LEG-05` (P0/P1):** Signed agreements, immutable audit log carve-out, and Firestore region confirmation.
- **`APP-01`, `APP-02` (P1):** Post-deploy App Check telemetry (`48–72h >= 95%`) and Nigerian carrier/device QA (App Check enforcement stays **OFF**).

---

## 2. Recommended Next Phase (Phase 3B.8 Focused Hardening Patch)

Prior to requesting operator deployment authorization for Stage A Expand -> Stage B Hosting -> Stage C Lock Audit -> Stage D Contract:
1. Close **`ADV-5`** (lock `passports/events` create & `publicPassports` delete when `verificationLevel == 'INDEPENDENTLY_VERIFIED'`).
2. Close **`ADV-1`**, **`ADV-2`**, **`ADV-3`** (disallow backdated client `termsAcceptedAt` on legacy updates, verify `getAfter(...).acceptedAt == request.time` on `REACCEPTANCE`, restrict `REGISTRATION` subcollection writes).
3. Fix **`planPassportLockBackfill()`** (`DOM_P6` Map-based lock/mismatch check, `DOM_P7` deterministic sorting, `DOM_P7b` malformed quarantine bucket).
4. Close **`ADV-4`**, **`ADV-6`**, **`ADV-7a/b`**, and **`DOM_P3`–`DOM_P5`, `DOM_P8`** + add Emulator & unit regression tests replacing the weak assertions found in [`PHASE_3B7_TEST_ASSURANCE_REPORT.md`](PHASE_3B7_TEST_ASSURANCE_REPORT.md).
5. Operationalize the exact `firebase.json` Stage A Rules swap check before any production deploy.

---

## 3. Deliverable Index (`docs/pilot/v1.0/phase-3/`)

1. [`PHASE_3B7_GIT_AND_BASELINE_AUDIT.md`](PHASE_3B7_GIT_AND_BASELINE_AUDIT.md)
2. [`PHASE_3B7_PASSPORT_AND_IMPACT_SECURITY_AUDIT.md`](PHASE_3B7_PASSPORT_AND_IMPACT_SECURITY_AUDIT.md)
3. [`PHASE_3B7_ACCOUNT_AND_TERMS_SECURITY_AUDIT.md`](PHASE_3B7_ACCOUNT_AND_TERMS_SECURITY_AUDIT.md)
4. [`PHASE_3B7_FIRESTORE_RULES_ADVERSARIAL_AUDIT.md`](PHASE_3B7_FIRESTORE_RULES_ADVERSARIAL_AUDIT.md)
5. [`PHASE_3B7_IMPACT_REPORTING_AUDIT.md`](PHASE_3B7_IMPACT_REPORTING_AUDIT.md)
6. [`PHASE_3B7_PUBLIC_PRIVACY_AUDIT.md`](PHASE_3B7_PUBLIC_PRIVACY_AUDIT.md)
7. [`PHASE_3B7_DEPLOYMENT_COMPATIBILITY_AUDIT.md`](PHASE_3B7_DEPLOYMENT_COMPATIBILITY_AUDIT.md)
8. [`PHASE_3B7_TEST_ASSURANCE_REPORT.md`](PHASE_3B7_TEST_ASSURANCE_REPORT.md)
9. [`PHASE_3B7_CANONICAL_FINDING_RECONCILIATION.md`](PHASE_3B7_CANONICAL_FINDING_RECONCILIATION.md)
10. [`PHASE_3B7_FINAL_DEPLOYMENT_READINESS_REPORT.md`](PHASE_3B7_FINAL_DEPLOYMENT_READINESS_REPORT.md)
