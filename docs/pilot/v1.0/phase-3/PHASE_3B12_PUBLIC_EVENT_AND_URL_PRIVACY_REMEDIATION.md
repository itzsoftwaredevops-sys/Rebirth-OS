# Phase 3B.12 — AUD-3B11-6: Public Event-List Integrity & Unsafe URL Schemes

**Mode:** Local remediation only · **HEAD:** `138c5c5` · **Live production:** `2feb021` (unchanged)
**Status:** FIXED LOCALLY — PENDING PHASE 3B.13 INDEPENDENT VERIFICATION

## 1. Original defect
- `publicPassports/{num}/events` `allow list` returned orphaned public events that had no backing private custody event.
- `ftp://` and other non-HTTP schemes bypassed the rules URL pattern.

## 2. Remediation
**Rules** ([`firebase/firestore.rules`](../../../../firebase/firestore.rules)):
- `publicPassports/{num}/events/{eventId}` `allow get` now requires all of the following:
  - the public passport has a publicly readable backing passport;
  - `passports/{pid}/events/{eventId}` exists;
  - its `passportId` equals the projection's `passportId`;
  - its `eventHash` equals the public event's `eventHash`.
- Stage D `allow list: if isPlatformAdmin();`. Firestore `list` rules cannot perform a per-document `exists()` lookup keyed on each result's ID; an earlier attempt denied even clean lists. Collection listing is therefore closed to the public in Stage D.
- `publicPassports` accepts an optional `publicEventIds` array. Readers fetch each event by ID with `getDoc`, which goes through the strict `allow get` check.
- `hasNoPublicPiiPattern()` now rejects:
  - any `scheme://`, case-insensitive and tolerant of whitespace around `:`;
  - `mailto:`, `tel:`, `sms:`, `javascript:`, `vbscript:` and `data:`;
  - `www` followed by optional whitespace and a dot;
  - shorteners, emails, phone numbers and GPS coordinates (existing rules).
- Stage A keeps `allow list` so that live `2feb021` timelines and rollback keep working (see the AUD-3B11-1 report).

**Client:**
- [`src/services/passportService.ts`](../../../../src/services/passportService.ts) maintains `publicEventIds` inside the custody transaction. `getPublicPassportByNumber()` fetches events by ID, with a Stage A list fallback.
- [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts): `URL_PATTERN` and `URL_REPLACE_PATTERN` cover the same schemes. The `www` branch is `\bwww\s*\.\s*\S+`, so `www . evil.ng` is detected.

## 3. Evidence
- **Emulator, Scenario O** ([`firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts)):
  - anonymous `getDoc` of a valid backed event is ALLOWED;
  - anonymous `getDocs` on the events collection is DENIED;
  - orphan event, public/private hash mismatch, and wrong `passportId` events are all DENIED on `get`;
  - revoked, orphan, mismatched and deleted-backing projections remain DENIED;
  - 16 PII/URL payloads are DENIED, including `ftp://`, `FTPS://`, `http : //`, `mailto:`, `tel:`, `javascript:`, `data:` and `WWW . PHISH.NG`;
  - `Dell Latitude 15.6 inch 16GB RAM 2.40GHz` and `HP ProBook 450 G8 14.0-inch 16:9 2.3GHz` are ALLOWED.
- **Unit** ([`publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts)): scheme / obfuscation detection and the two hardware strings returning `[]`.
- **Test expectation change (disclosed):** the 3B.12 assertion for `sanitizePublicResourceTitle('Dell ftp://evil.ng/a HtTpS://Evil.Test/Path Latitude')` was corrected to `'Dell [REDACTED] Latitude'`. The existing sanitizer intentionally collapses adjacent `[REDACTED]` tokens (pre-existing `privacy.ts` behaviour). Both URLs are still removed.

## 4. Limitations
- Public events are readable only through `getDoc` by ID in Stage D. Projections without `publicEventIds` (legacy records) will show no timeline under Stage D until they are republished.
- Republishing those projections is a production data operation. It is out of scope and requires separate operator approval.
