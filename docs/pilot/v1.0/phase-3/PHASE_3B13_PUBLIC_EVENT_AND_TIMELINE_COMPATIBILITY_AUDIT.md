# Phase 3B.13 — Independent Audit: Public Event Integrity, URL Privacy (`AUD-3B11-6`) & Legacy Timeline Compatibility (§4.C)

**Mode:** Strict Independent Audit (Read-Only) · **HEAD:** `138c5c5` · **Live Production:** `2feb021` (unchanged)
**Verdict on `AUD-3B11-6` (Security Controls):** **VERIFIED**
**Verdict on Section 4.C (Legacy Timeline & Stage D Compatibility):** **COMPATIBILITY / LIFECYCLE BLOCKER FOR STAGE D (`AUD-3B13-2`, P2)**

## 1. Security Controls Verification (`AUD-3B11-6`)
Verified directly via Firestore Emulator (`tests/security/firestore.rules.test.ts` Scenario O + `probe_emulator_3b13.mjs`) and unit suite (`tests/unit/publicPrivacy.test.ts`):
- **Public event reads (Stage D):** Anonymous `getDoc` on valid backed event `ev-1` -> **ALLOWED**. Anonymous `getDocs` collection `list` -> **DENIED** (`allow list: if isPlatformAdmin();`).
- **Orphan / tampered / mismatched events:** Orphaned event (no backing private event), hash-mismatched public event, and wrong-`passportId` backing event -> **ALL DENIED** on `getDoc`. Deleted or revoked backing passport -> parent and events immediately **DENIED**.
- **Unsafe URL schemes & obfuscation:** Direct Rules update tests reject `HTTPS://`, `Http://`, `WWW.`, `WwW.`, `WWW . PHISH.NG`, `ftp://`, `FTPS://`, `http : //`, `mailto:`, `tel:`, `javascript:`, `data:`, and decimal GPS coordinates (`16/16` payloads **DENIED**). Client `detectPublicPiiIndicators()` mirrors these patterns.
- **Legitimate hardware specs:** `Dell Latitude 15.6 inch 16GB RAM 2.40GHz` and `HP ProBook 450 G8 14.0-inch 16:9 2.3GHz` -> **ALLOWED** at both Rules and client sanitizer (`[]`).

## 2. Independent Section 4.C Audit — Legacy Public Passport Timeline Compatibility (`AUD-3B13-2`)

### A. Confirmed Stage D Behaviour on Legacy Projections (Emulator-Proven)
In `probe_emulator_3b13.mjs` against a seeded legacy `publicPassports/REB-NG-2026-LEGACY01` document lacking `publicEventIds`:
- **Under Stage A:** `getDocs(collection(anonA, 'publicPassports/REB-NG-2026-LEGACY01/events'))` -> **ALLOWED (`docs=1`)**.
- **Under Stage D:** `getDoc(doc(anonD, 'publicPassports/REB-NG-2026-LEGACY01'))` -> **ALLOWED (`exists=true, hasPublicEventIds=false`)**; `getDocs(collection(anonD, 'publicPassports/REB-NG-2026-LEGACY01/events'))` -> **DENIED (`permission-denied`)**. In [`src/services/passportService.ts`](../../../../src/services/passportService.ts) (L338–354), `getPublicPassportByNumber()` catches this error and returns `events: []` — **silent empty timeline**.

### B. Two Additional Client Lifecycle Regressions Discovered by Source Inspection & Emulator Probe
1. **`appendCustodyEvent()` drops prior legacy events ([`passportService.ts`](../../../../src/services/passportService.ts#L480-L495)):**
   When a new custody event `ev-new` is appended to a legacy `PUBLIC` passport whose `publicPassports/{num}` doc lacks `publicEventIds`, `existingEventIds` evaluates to `undefined`, and `tx.set(publicRef, buildPublicPassportDoc(updatedPassport, [eventRef.id]))` writes `publicEventIds: [eventRef.id]`. From that point forward — under **both Stage A and Stage D** — `getPublicPassportByNumber()` takes the `Array.isArray(data.publicEventIds)` branch and **hides all prior legacy events**.
2. **`togglePassportVisibility()` PUBLIC -> PRIVATE leaves orphaned event docs under Stage D ([`passportService.ts`](../../../../src/services/passportService.ts#L531-L538)):**
   Before deleting `publicPassports/{num}`, `togglePassportVisibility()` queries `getDocs(collection(db, 'publicPassports', passportNumber, 'events'))`. Emulator probe confirmed that for a non-admin owner (`owner1`), this `getDocs` call is **DENIED (`permission-denied`)** under Stage D. `.catch(() => [])` suppresses the error, deleting the parent projection (so no privacy leak occurs) while leaving the `events/*` subcollection documents orphaned.

### C. Required Section 4.C Answers
| Question | Verified Answer |
| :--- | :--- |
| Classification | **Compatibility & data-migration defect** (`AUD-3B13-2`, P2 Stage D blocker) — NOT a privacy/security leak. |
| Affected records in principle | Any existing production `publicPassports/{num}` document created prior to Phase 3B.12 (lacking `publicEventIds`), and any `PUBLIC` passport republished by `adminVerifyPassportIndependently()` when `!publicSnap.exists()`. Production count is **NOT VERIFIED** (production read prohibited). |
| Does new publication create `publicEventIds`? | **Yes** — `issuePassportForResource()` writes `publicEventIds: [eventRef.id]`, and `togglePassportVisibility()` (PRIVATE -> PUBLIC) writes `events.map(ev => ev.id).slice(0, 100)`. |
| Is republishing / backfill required? | **Yes**, before Stage D cutover, for any existing `publicPassports` doc lacking `publicEventIds`. |
| Can republishing be done safely and atomically? | **Yes**, via an operator-approved, idempotent admin-only transaction reading `passports/{pid}/events` and updating `publicPassports/{num}.publicEventIds` without weakening Rules. |
| Is a read-only inventory sufficient to identify affected records? | **Yes** — a bounded, paginated Stage C read-only scan of `publicPassports` checking `!Array.isArray(doc.publicEventIds)` identifies every affected record without mutating production. |
| Should Stage D be blocked until a migration plan is approved? | **YES.** Stage D MUST remain blocked until (1) `appendCustodyEvent()` and `togglePassportVisibility()` are fixed, and (2) Stage C read-only inventory confirms zero unmigrated `publicPassports` docs (or an approved backfill completes). |
| Can timelines be preserved without weakening public read Rules? | **Yes** — backfilling `publicEventIds` preserves full timelines under Stage D's strict per-event `allow get` without re-opening anonymous `allow list`. |
