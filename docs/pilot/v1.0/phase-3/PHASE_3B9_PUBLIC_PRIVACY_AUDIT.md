# REBIRTH OS — Phase 3B.9: Public Privacy & Error Sanitization Audit (`ADV-6`, `DOM-P3..P5`, `F04-1/3/6`)

**Audit Date (UTC):** `2026-12-12T19:16Z`  
**Inspected Files:** [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts#L1-L149), [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L87-L96), [`src/services/passportService.ts`](../../../../src/services/passportService.ts#L76-L130), [`src/services/adminService.ts`](../../../../src/services/adminService.ts)

---

## 1. Verified Phase 3B.8 Hardening

1. **RE2 Dotall Enforcement (`hasNoPublicPiiPattern(val)` — `firebase/firestore.rules` L87–96):**
   - Covers `publicPassports` (`resourceTitle`, `manufacturer`, `model`), `publicPassports/events.location`, and `stakeholderInterviews` using `(?s)` dotall regex so multiline `\n`, `@handles`, lowercase `https://`, `www.`, and 7+ digit phone strings are blocked at the Rules boundary.
   - Emulator Scenarios K & M confirm multiline email, `@handle`, and hardware PII are **DENIED** when written in lowercase.
2. **Client-Side Write & Read Allowlist (`src/domain/privacy.ts` L1–113):**
   - `sanitizePublicHardwareField()` (`L69–77`), `sanitizePublicResourceTitle()` (`L40–62`), and `sanitizePublicLocation()` (`L91–113`) enforce NFKC normalization, case-insensitive DMS stripping (`/i`), `@handle` redaction, and Nigerian street-marker cleanup.
   - Domain probe **`RT_DOM_5`** (`esbuild` against `src/domain/privacy.ts`) verified `"HP ProBook HTTPS://EVIL.TEST/LEAK"` -> `"HP ProBook [REDACTED]"` and hardware field -> `null`.

---

## 2. Independent Red-Team Probes (`RT3a`, `RT3b`, `RT3c`, `RT_DOM_4`)

| Probe ID | Attack / Edge Case | Observed Result | Severity & Gap ID |
| :--- | :--- | :--- | :---: |
| **`RT3a`** *(Rules Emulator)* | Authenticated owner writes `resourceTitle: "Laptop HTTPS://EVIL.TEST/LEAK"` and `manufacturer: "WWW.PHISH.NG"` directly via Firestore SDK | **`ALLOWED`** | **P2 (`RT-PRIV-1`):** `hasNoPublicPiiPattern()` (`firebase/firestore.rules` L87–96) uses `'(?s).*https?://.*'` and `'(?s).*www\\..*'` without case-insensitive `i` flag (`(?si)`), letting uppercase `HTTPS://` and `WWW.` pass Rules validation. *(Client `sanitizePublicPassport` redacts on UI write/read.)* |
| **`RT3b`** *(Rules Emulator)* | Authenticated owner writes decimal GPS `resourceTitle: "Dell Latitude 11.7562, 9.3389"` directly via Firestore SDK | **`ALLOWED`** | **P2 (`RT-PRIV-1`):** Rules regex in `hasNoPublicPiiPattern()` has no decimal GPS coordinate pattern (`11.7562, 9.3389` has only 6 digits so it also slips past the phone length rule). |
| **`RT3c`** *(Rules Emulator)* | Unauthenticated user calls `getDoc(publicPassports/{num})` after an admin deletes the backing private `passports/{id}` document | **`ALLOWED`** | **P2 (`RT-PRIV-1`):** `publicPassports` `allow get: if true;` omits `exists(/databases/$(database)/documents/passports/$(resource.data.passportId))`, leaving stale public projections readable if a private passport is deleted. |
| **`RT_DOM_4`** *(Domain ESBuild)* | Passed `new Error("invalid-argument: Document field foo.bar has unsupported value")` into `sanitizeFirestoreError(err, "Fallback")` | Returned **`"invalid-argument: Document field foo.bar has unsupported value"`** verbatim | **P3 (`RT-ERR-1`):** `INTERNAL_ERROR_LEAK_PATTERN` (`src/domain/privacy.ts` L115–149) catches `rebirth-os`, `/documents/`, `firebase`, `firestore`, `grpc`, `code[:=]` and console URLs, but misses unprefixed `invalid-argument` / raw field names when returned verbatim on L148. |

---

## 3. Conclusion

- Core client-side read/write sanitization and RE2 dotall `@handle`/lowercase URL blocks in `privacy.ts` and `firestore.rules` are **`VERIFIED`** and pass all `publicPrivacy.test.ts` (`6/6`) and Scenario K/M checks.
- Case-insensitive `(?si)` URL regex + decimal GPS check (`RT3a`, `RT3b`), backing private passport existence check (`RT3c`), and `invalid-argument` error masking (`RT_DOM_4`) are documented as **P2/P3 hardening items (`RT-PRIV-1`, `RT-ERR-1`)**. External Nigerian legal/NDPA review (`LEG-01`, `LEG-02`) remains **`OPEN`**.
