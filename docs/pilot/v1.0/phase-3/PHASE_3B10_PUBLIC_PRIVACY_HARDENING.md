# REBIRTH OS — Phase 3B.10: Public Privacy Rule Hardening (`RT-PRIV-1`)

**Date (UTC):** `2026-12-12T21:05Z`  
**Finding ID:** `RT-PRIV-1` *(related to `F03-6`, `F04-1`, `F04-3`, `RT3a`, `RT3b`, `RT3c`)*  
**Original Severity:** **P2**  
**Status:** **`FIXED LOCALLY`**

---

## 1. Root Cause

Phase 3B.9 direct-SDK Emulator probes reproduced three bypasses:
1. **`RT3a`:** `hasNoPublicPiiPattern()` in Firestore Rules matched URLs case-sensitively (`(?s).*https?://.*`), allowing uppercase `HTTPS://EVIL.TEST/LEAK` and `WWW.PHISH.NG` to persist.
2. **`RT3b`:** Rules lacked decimal GPS coordinate pair matching, letting `"Dell Latitude 11.7562, 9.3389"` pass direct SDK writes.
3. **`RT3c`:** `publicPassports` `allow get: if true;` and `publicPassports/events` read rules did not check backing private passport existence, `PUBLIC` visibility, `passportNumber` consistency, or active non-revoked status, leaving orphaned/deleted/revoked public projections readable.

---

## 2. Files & Functions Changed

- [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L87-L590) & mirrored identically in [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand):
  - Updated `hasNoPublicPiiPattern(val)` to use RE2 case-insensitive URL/short-link matching (`(?si).*https?://.*`, `(?si).*www\\..*`, `(?si).*(?:wa\\.me|t\\.me)/.*`), case-insensitive DMS matching, and bounded decimal lat/lon coordinate pair detection without false-positives on ordinary hardware measurements (`15.6 inch`, `2.40GHz`).
  - Added `isPubliclyReadableBackingPassport(passportNumber, passportId)` verifying backing `passports/{passportId}` exists, matches `passportNumber`, has `publicVisibility == 'PUBLIC'`, and is NOT in `['CANCELLED', 'SUSPENDED', 'REVOKED']`.
  - Enforced `isPubliclyReadableBackingPassport()` on `publicPassports/{passportNumber}` `allow get`, `allow create, update` (blocking `CANCELLED`/`SUSPENDED`/`REVOKED`), and `publicPassports/{passportNumber}/events/{eventId}` `allow get` / `allow list` (including `exists(...)` on backing private event for existing nested public events while preserving `resource == null` for clean non-existent 404 lookups).
- [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts): Aligned client decimal GPS regex boundaries with Rules precision.
- [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts) (Scenario O) & [`tests/unit/publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts).

---

## 3. Adversarial Test Scenario & Actual Results

- Emulator Scenario O (`firestore.rules.test.ts`, `781ms`, passed within `27/27` Exit `0`):
  - Uppercase & mixed-case URLs (`HTTPS://`, `Http://`, `WWW.`, `WwW.`) across `resourceTitle` & `manufacturer`, plus positive/negative/semicolon decimal GPS pairs (`+11.7562, -9.3389`, `-6.5244, 3.3792`, `11.7562;9.3389`): **ALL DENIED** via direct SDK.
  - Benign hardware specification (`"Dell Latitude 15.6 inch 16GB RAM 2.40GHz"`): **ALLOWED**.
  - Valid `PUBLIC` passport projection & nested event `getDocs`: **ALLOWED**; non-existent doc returns `{ exists: false }`; stale orphan, deleted-backing private passport (`deleteDoc('passports/pass-a')`), `REVOKED` passport, and mismatched `passportNumber` projections + nested events: **ALL DENIED**.

---

## 4. Remaining Limitation

As observed in testing, `PHONE_PATTERN` (`[0-9][0-9\s()./-]{6,}[0-9]`) intentionally flags long hyphenated digit strings such as ISO dates (`2026-12-12`) in public titles to eliminate phone-number obfuscation with dashes; titles should avoid 8+ digit hyphenated numbers.
