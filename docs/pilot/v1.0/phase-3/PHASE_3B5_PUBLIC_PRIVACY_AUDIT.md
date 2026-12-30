# REBIRTH OS — Phase 3B.5: Public Passport Privacy & Error Hygiene Audit (Audit D)

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Inspected Files:** [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts), [`src/validation/schemas.ts`](../../../../src/validation/schemas.ts), [`src/services/passportService.ts`](../../../../src/services/passportService.ts), [`src/features/passports/PassportDetailPage.tsx`](../../../../src/features/passports/PassportDetailPage.tsx), [`src/features/passports/PublicPassportPage.tsx`](../../../../src/features/passports/PublicPassportPage.tsx), [`firebase/firestore.rules`](../../../../firebase/firestore.rules), [`tests/unit/publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts).  
**Verdict:** **`PARTIALLY VERIFIED`** — Rules whitelist prevents structured PII keys (`ownerUid`, `email`, `notes`), **but** text sanitization (`privacy.ts`) is heuristic client-only logic, read-time sanitization is missing (`D-1`), and `F04-6` error sanitization is only wired on 1 page.

---

## 1. Adversarial Input Testing Across 10 Categories (`src/domain/privacy.ts` Inspection)

| Adversarial Input Category | Test Example | `detectPublicPiiIndicators()` / `sanitizePublicResourceTitle()` / `sanitizePublicLocation()` Behaviour | Bypass Risk |
| :--- | :--- | :--- | :---: |
| **1. Personal names** | `"Dell 5420 — Amina Bello"` / `"custodian: Ibrahim Musa"` | **UNDETECTED** — No name dictionary/NER or keyword check (`"owner"`, `"attn"`, `"from"`). Passes Zod & `sanitizePublicResourceTitle` verbatim. | **MEDIUM** |
| **2. Email addresses** | Standard `a@b.ng`; obfuscated `amina [at] org dot ng` | Standard `EMAIL_PATTERN` catches `@domain.tld`; obfuscated `at`/`dot` or spaces around `@` **UNDETECTED**. | **LOW–MEDIUM** |
| **3. Nigerian & international phones** | `+2348031234567`, `0803 123 4567`, `0803.123.4567`, `+234/803/123/4567`, fullwidth digits, OR serial `"Latitude 5420-123456"` | `PHONE_PATTERN` (`(?:\+?\d[\d\s\-()]{6,}\d)`) catches standard space/hyphen/paren formats; **misses dots/slashes** (`0803.123.4567`), and **false-positives** on 8+ digit serial numbers (`"SN 12345678"` triggers `PHONE_NUMBER`!). | **MEDIUM** |
| **4. Street addresses (Nigerian formats)** | `"No. 14 Kano Rd, Dutse"` vs `"14 GRA Phase 2, Federal Lowcost Estate, Shop 5, Jigawa"` | `STREET_ADDRESS_PATTERN` catches `plot/house/no./street/road/ave/close/crescent/lane/p.o. box`; **misses** Nigerian terms `GRA`, `Quarters`, `Estate`, `Phase`, `Layout`, `Extension`, `Way`, `Plaza`, `Suite`, `Flat`, `Shop`, `Junction`. | **HIGH** |
| **5. GPS coordinates** | `"11.7471, 9.3389"` vs `"11.75, 9.34"` vs `"11.7471 9.3389"` vs `"11°44'49\"N 9°20'20\"E"` | `GPS_COORD_PATTERN` requires `3+` decimals AND a comma; 2-decimal coords, space-separated coords, and DMS (`11°44'49"N`) pass **UNDETECTED**. | **MEDIUM** |
| **6. Private notes (`notes`, `evidenceReference`)** | Custody event notes & evidence refs | Never projected onto `publicPassports` or `publicPassports/events`; Rules `hasOnly` rejects `notes` / `evidenceReference` on public collections (**Verified in Emulator Scenario D**). | **LOW (Blocked)** |
| **7. Embedded identifiers (`NIN`, `BVN`, handles)** | `"Asset NIN-12345678901"`, `"IG: @amina_b"`, serials | Social handles (`@handle`) pass undetected; 11-digit uninterrupted NIN triggers `PHONE_PATTERN`. | **MEDIUM** |
| **8. URLs & markup injection** | `"https://evil.test/phish?u=1"`, `"<script>alert(1)</script>"` | React JSX escapes `<script>` text safely against XSS in `PublicPassportPage.tsx`; **however**, `http(s)://` URLs with tokens/tracking params pass undetected into `resourceTitle` & `location`. | **LOW–MEDIUM** |
| **9. Unusual spacing & Unicode** | `"u\u200bser@a.ng"` (zero-width space), Cyrillic homoglyphs | Zero-width spaces break regex patterns; not normalized via `.normalize('NFKC')` before matching. | **MEDIUM** |
| **10. Mixed text (`Plot 5 Kano Rd, Dutse, Jigawa, NG`)** | Multi-segment comma string | `sanitizePublicLocation()` drops segments matching `STREET_ADDRESS_PATTERN`, leaving `"Dutse, Jigawa, NG"` cleanly — **provided** comma-delimited (`"Plot 5 Kano Rd Dutse"` without commas drops the whole string to `'Coarse Region Only (Redacted)'`). | **LOW** |

---

## 2. Concrete Architectural & Privacy Findings (`D-1` – `D-2`)

### Finding `D-1` (`P2` — Documentation vs. Implementation Contradiction): Missing Read-Time Sanitization
- **Evidence:** [`src/services/passportService.ts` L288–329](../../../../src/services/passportService.ts#L288-L329) (`getPublicPassportByNumber()`).
- **Finding:** `getPublicPassportByNumber()` returns `data.resourceTitle` and `ev.location` verbatim from Firestore **without** calling `sanitizePublicResourceTitle()` or `sanitizePublicLocation()` on read (unlike `sanitizePublicPassport()` at L76–100). This directly contradicts the updated statement in [`docs/pilot/v1.0/PILOT_CHARTER.md` L41](../PILOT_CHARTER.md#L41) (*"existing unmigrated public records (if any) rely on read-time sanitization"*). Any pre-Phase-3B `publicPassports` document with accidental PII stays unsanitized on QR scan.

### Finding `D-2` (`P2`): No Server-Side Rules Check on Public Text & `publicPassports.passportId` Exposure + Partial `F04-6` Adoption
1. **Zero Backend Validation on `publicPassports.resourceTitle` / `location`:** `firebase/firestore.rules` L380–403 and L420–450 restrict field *names* via `keys().hasOnly(...)`, not field *values* (e.g., max length or `@` rejection). A direct-SDK call by an authenticated owner bypasses Zod and `privacy.ts` completely.
2. **Structured Location Controls (`PassportDetailPage.tsx` L81–86, L273–315):** Verified present cleanly in UI (City, State/Region, Country Code `<Input>`s call `formatPublicLocation` + `setValue('location', ...)`), **but** enforceable only through client Zod schema, not backend Rules or separate Firestore fields.
3. **Private Path / `passportId` Exposure (`publicPassports.passportId`):** Every public passport document legitimately carries `passportId` (`PublicPages`/`publicPassports` whitelist L382) so UI projections work, while raw `passports/{passportId}` reads remain strictly blocked (`Emulator Scenario D`). However, combined with `F03-7` Finding **C-6**, exposing `passportId` lets an unprivileged authenticated attacker reference a victim's `passportId` inside their own forged `impactRecords` write.
4. **Incomplete `F04-6` Error Sanitization Rollout:** `sanitizeFirestoreError()` is implemented in `src/domain/privacy.ts` L78–98, tested in `publicPrivacy.test.ts`, and used in `PassportDetailPage.tsx`, **but NOT wired** in `ResourceDetailPage.tsx` L45/L61, `ImpactAnalyticsPage.tsx` L137, `AdminPages.tsx`, or other pages.
5. **Untampered Verification Distinctions:** Verified `RECORDED`, `ATTESTED`, and `INDEPENDENTLY_VERIFIED` badges stay intact, and `PassportDetailPage.tsx` L217–218 explicitly discloses: *"Client-side SHA-256 chaining is tamper-evident only and is not blockchain verification or independent proof that a physical event occurred."*
