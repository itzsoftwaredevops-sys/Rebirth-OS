# REBIRTH OS — Phase 3B.9: Canonical Finding Reconciliation Matrix

**Audit Date (UTC):** `2026-12-12T19:16Z`  
**Scope:** Reconciles all `24` canonical findings from Phase 3A/3B/3B.5/3B.6/3B.7 (`23` Phase 3A findings + `F04-5`), Phase 3B.8 closures, AND newly identified Phase 3B.9 red-team residuals (`RT-*`). Nothing is silently dropped.

---

## 1. Canonical Phase 3A – 3B.8 Finding Matrix

| Finding ID *(Refs)* | Orig. Sev. | Phase 3B.8 Final Claim | Phase 3B.9 Independent Verification Evidence | Phase 3B.9 Audit Status | Residual Tracking |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **`LEG-01`** | **P0** | `OPEN` | No external Nigerian counsel / DPCO NDPA 2023 memo exists | **`NOT VERIFIED`** *(External Gate)* | Blocks Physical Pilot |
| **`LEG-02`** *(`G-4`)* | **P0** | `OPEN` | `PublicPages.tsx` draft banners intact; unapproved & undeployed | **`PARTIALLY VERIFIED`** *(External Gate)* | Blocks Physical Pilot |
| **`PAR-01`** | **P0** | `OPEN` | `0` physical recovery partners CAC/NESREA vetted offline | **`NOT VERIFIED`** *(External Gate)* | Blocks Physical Pilot |
| **`GOV-01`** | **P0** | `OPEN` | Draft partner/pilot templates unreviewed & unsigned | **`PARTIALLY VERIFIED`** *(External Gate)* | Blocks Physical Pilot |
| **`LEG-03`** *(`B-1`–`B-4`, `ADV-1`–`3`)* | **P1** | `FIXED LOCALLY` | Emulator `RT2a`, `RT2b`, Scenario N & `authService.test.ts` (`6/6`) confirm signup binding, no legacy backdate, & replay block | **`VERIFIED`** *(Tech)* | Legal approval (`LEG-01/02`) stays `OPEN` |
| **`LEG-04`** | **P1** | `OPEN` | Manual Spark DSAR SOP & immutable log carve-out unreviewed | **`PARTIALLY VERIFIED`** *(External Gate)* | Blocks Physical Pilot |
| **`LEG-05`** | **P1** | `OPEN` | Draft DPA controller/processor roles & region unconfirmed | **`PARTIALLY VERIFIED`** *(External Gate)* | Blocks Physical Pilot |
| **`APP-01`** | **P1** | `OPEN` | Post-deploy 48–72h App Check telemetry (`>= 95%`) not yet run | **`NOT VERIFIED`** *(Post-Deploy)* | Required post-deploy |
| **`APP-02`** | **P1** | `OPEN` | Nigeria mobile/carrier QA matrix pending post-deploy | **`NOT VERIFIED`** *(Post-Deploy)* | Required post-deploy |
| **`F03-5`** *(`C-4`, `ADV-4`, `DOM_P6`–`7b`)* | **P1** | `FIXED LOCALLY` | Org issuance, `runTransaction` contention & `ADV-4` verified (`Scenario K`); **however** `RT_DOM_1` shows `locks[0]` hides multi-lock conflict & no un-capped Stage C runner | **`PARTIALLY VERIFIED`** | Tracked as **`RT-MIG-1`** |
| **`MET-01`** *(`E-1`, `ADV-7a/b`, `DOM_P8`)* | **P1** | `FIXED LOCALLY` | `DOM-P8` & `ADV-7b` verified (`impact.test.ts` `10/10`, Scenario L); **however** `RT4a` mutates `measuredWeightGrams: -500` on approve & `RT_DOM_3` allows whitespace `resourceId` | **`PARTIALLY VERIFIED`** | Tracked as **`RT-IMP-1`**, **`RT_DOM_3`** |
| **`F03-1`** *(`C-2`)* | **P2** | `VERIFIED` | Standalone admin lifecycle skip denied in Scenario K & rules checks | **`VERIFIED`** | None |
| **`F03-2`** | **P2** | `VERIFIED` | Partner 7-state transition rules enforced in Scenario M | **`VERIFIED`** | None |
| **`F03-3`** *(`C-1`)* | **P2** | `VERIFIED` | `hasTrimmedMin()` validated across partner/impact/dispute transitions | **`VERIFIED`** | None |
| **`F03-4`** *(`C-3`)* | **P2** | `FIXED LOCALLY` | Scenario L confirms trailing `reviewHistory` entry validation; minor ordering/timestamp parity noted in `RT4a` | **`PARTIALLY VERIFIED`** | Tracked in **`RT-IMP-1`** |
| **`F03-6`** *(`C-5`, `ADV-6`)* | **P2** | `FIXED LOCALLY` | `(?s)` dotall `@handle`/phone/lowercase URLs denied; **however** `RT3a` (`HTTPS://`), `RT3b` (GPS), `RT3c` (orphaned public read) succeeded | **`PARTIALLY VERIFIED`** | Tracked as **`RT-PRIV-1`** |
| **`F03-7`** *(`C-6`)* | **P2** | `VERIFIED` | Cross-tenant `impactRecords` binding verified in Scenario L | **`VERIFIED`** | None |
| **`F04-1` / `F04-3`** *(`D-1`, `D-2`, `DOM_P3/4`)* | **P2** | `FIXED LOCALLY` | `privacy.ts` (`6/6` + `RT_DOM_5`) scrubs URLs/DMS/hardware fields cleanly in UI; server-side parity gaps tracked in `RT-PRIV-1` | **`VERIFIED`** *(Client)* / **`PARTIALLY VERIFIED`** *(Rules)* | Tracked in **`RT-PRIV-1`** |
| **`GOV-02`** *(`G-1`)* | **P2** | `VERIFIED` | `PILOT_CHARTER.md` & `PHASE_3B8_DOCUMENTATION_CORRECTIONS.md` match actual code | **`VERIFIED`** | None |
| **`MET-02`** *(`E-2`)* | **P2** | `VERIFIED` | `adminGetCohortMetrics()` (`cohortMetrics.test.ts` `2/2`) fail-closes `null` expiry | **`VERIFIED`** | Optional 200+ partner cap UI note |
| **`MET-03`** *(`F-1`)* | **P2** | `VERIFIED` | `stakeholderInterviews` checks `consentObtained`, `anonymisedConfirmed`, `hasNoPublicPiiPattern`, immutable `createdAt` (`L856–882`, Scenario M) | **`VERIFIED`** | None |
| **`F04-6`** *(`G-3`, `DOM_P5`)* | **P3** | `FIXED LOCALLY` | `sanitizeFirestoreError()` blocks project IDs/URLs; **however** `RT_DOM_4` shows unprefixed `invalid-argument` string passes verbatim | **`PARTIALLY VERIFIED`** | Tracked as **`RT-ERR-1`** |
| **`F04-5`** *(`ADV-5`)* | **P1/P2** | `FIXED LOCALLY` | `RT1a`, `RT1b`, `RT1c`, `RT5`, Scenario K prove verified custody events & public projections are immutable to non-admins | **`VERIFIED`** | Clean |
| **`H-1`** *(Rollout)* | **P1** | `PARTIALLY VERIFIED` | Stage A <-> Stage D diff + `3/3` compatibility tests verified; **however** `firebase.json` hardcodes Stage D & `deploy-preflight.mjs` is stale | **`PARTIALLY VERIFIED`** | Tracked as **`RT-OPS-1`**, **`RT-MIG-1`** |

---

## 2. New Phase 3B.9 Red-Team Residual Register (`RT-*`)

| Residual ID | Sev. | Location | Verified Failure | Required Resolution |
| :--- | :---: | :--- | :--- | :--- |
| **`RT-MIG-1`** | **P1 Pre-Mig** | [`passportLockMigration.ts#L201`](../../../../src/domain/passportLockMigration.ts#L201), `scripts/` | `locks[0]` hides multi-lock resource conflicts (`RT_DOM_1`) + no un-capped paginated Stage C scanner exists | Quarantine `locks.length > 1`; build un-capped paginated Stage C runner |
| **`RT-OPS-1`** | **P1 Deploy** | [`firebase.json#L3`](../../../../firebase.json#L3), [`scripts/deploy-preflight.mjs`](../../../../scripts/deploy-preflight.mjs) | `firebase.json` hardcodes Stage D; preflight references v0.9.3 gate docs & lacks Stage A/C/D guards | Enforce Stage A target during Stage 1 deploy & update `deploy-preflight.mjs` |
| **`RT-IMP-1`** | **P2** | [`firebase/firestore.rules#L751-L775`](../../../../firebase/firestore.rules#L751-L775) | Admin approve allows mutating `measuredWeightGrams: -500`, `hasAll()` reordering, backdated `reviewedAt` (`RT4a`) | Lock `measuredWeightGrams` immutable & check prior array prefix + `reviewedAt` |
| **`RT-PRIV-1`** | **P2** | [`firebase/firestore.rules#L87-L96`](../../../../firebase/firestore.rules#L87-L96), `publicPassports` | Uppercase `HTTPS://`/`WWW.`, decimal GPS (`RT3a/b`), & stale read after private delete (`RT3c`) | Switch URL regex to `(?si)`, add GPS pattern, & check `exists(passports/$(passportId))` |
| **`RT-ERR-1`** | **P3** | [`src/domain/privacy.ts#L115-L149`](../../../../src/domain/privacy.ts#L115-L149) | Unprefixed `"invalid-argument: Document field ..."` passes verbatim (`RT_DOM_4`) | Extend `INTERNAL_ERROR_LEAK_PATTERN` to mask `invalid-argument` / `document field` |
| **`RT_DOM_3`** | **P3** | [`src/domain/impact.ts#L37-L51`](../../../../src/domain/impact.ts#L37-L51) | Whitespace `resourceId: "   "` accepted by `isNetEligibleImpactRecord()` | Add `(record.resourceId?.trim().length ?? 0) > 0` |
