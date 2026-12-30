# REBIRTH OS — Phase 3B.8: Public Privacy, Allowlist & Error Sanitisation (`ADV-6`, `DOM-P3`, `DOM-P4`, `DOM-P5`)

**Date (UTC):** `2026-12-12T18:30Z`  
**Findings Covered:** `ADV-6`, `DOM-P3`, `DOM-P4`, `DOM-P5` (**P2**) · Linked Findings: `F04-1`, `F04-3`, `F04-6`, `F-1`

---

## 1. Public Data Minimisation & Allowlist (`ADV-6`)

1. **Firestore Rules Dotall RE2 PII Guard ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L87-L96)):** Added `hasNoPublicPiiPattern(val)` using RE2 `(?s)` dotall flags (`!val.matches('(?s).*@.*')`, `!val.matches('(?s).*https?://.*')`, `!val.matches('(?s).*www\\..*')`, `!val.matches('(?s).*\\+?[0-9][0-9\\s()./-]{6,}[0-9].*')`), closing multiline `\n` bypasses, `@handle` without dot, URLs, and phone digits across:
   - `publicPassports/{passportNumber}` (`resourceTitle`, `manufacturer`, `model` + `<= 80` char bounds).
   - `publicPassports/{passportNumber}/events/{eventId}` (`location`).
   - `stakeholderInterviews/{interviewId}` (`referenceId`, `keyFindingsSummary`, `followUpActions`, plus `consentObtained == true` and immutable `createdAt`).
2. **Client Write + Read Hardware Sanitizer ([`src/domain/privacy.ts`](../../../../src/domain/privacy.ts), [`passportService.ts`](../../../../src/services/passportService.ts), [`adminService.ts`](../../../../src/services/adminService.ts), [`schemas.ts`](../../../../src/validation/schemas.ts)):**
   - Added [`sanitizePublicHardwareField()`](../../../../src/domain/privacy.ts) returning `null` if any PII indicator triggers on `manufacturer` or `model`.
   - Applied across `sanitizePublicPassport()`, `buildPublicPassportDoc()`, `getPublicPassportByNumber()` (defensive read-time allowlist), `adminVerifyPassportIndependently()`, and Zod input validation in `resourceRegistrationSchema`.

---

## 2. Adversarial Regex & Error Leak Fixes (`DOM-P3`, `DOM-P4`, `DOM-P5`)

1. **`DOM-P3` (Location Redaction):** Fixed `GPS_COORD_PATTERN` and `sanitizePublicLocation()` DMS regex to match case-insensitively (`/gi`) for both `[NSns]` and `[EWew]` pairs; explicitly stripped `SOCIAL_HANDLE_PATTERN` (`@handle`) and newline separators before segment slicing.
2. **`DOM-P4` (Resource Title Redaction):** Updated `sanitizePublicResourceTitle()` to scrub GPS coordinates (decimal & DMS) and `TITLE_ADDRESS_PHRASE_PATTERN` (street/plot/GRA/estate phrases) while preserving legitimate device model strings like `"Dell Latitude 5420"`.
3. **`DOM-P5` (Error Sanitization):** Hardened `sanitizeFirestoreError()` to detect missing-index errors (`requires an index` -> safe generic message without console link) and block falling through on `INTERNAL_ERROR_LEAK_PATTERN` (`https://`, `console.firebase`, `googleapis.com`, `rebirth-os`, `/documents/`, `projects/`, `firebase`, `firestore`, `grpc`, `code:`, `\n`, `at `, `/collection/doc` paths).

---

## 3. Verification Evidence

- **Emulator Scenarios D, K & M ([`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts)):** Multiline `\n` email + `@handle` + phone + URL in `publicPassports`, `manufacturer`/`model`, `publicPassports/events.location`, and `stakeholderInterviews` all fail (`PERMISSION_DENIED`).
- **Unit suite ([`tests/unit/publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts)):** `6/6` tests passed covering all 13 adversarial PII cases (multiline email, newline handles, `@handle`, Nigerian phones, estates/streets, GRA, lowercase/uppercase DMS GPS, zero-width & NFKC fullwidth `@`, URLs/links, PII in `manufacturer`/`model`) plus all 4 `sanitizeFirestoreError()` leak classes (missing-index console URL, permission-denied, unavailable, raw path/stack trace).

**Status:** **`FIXED LOCALLY`** *(Regex remains defense-in-depth alongside UI structured inputs and DSAR takedown; external NDPA legal approval `LEG-01`/`LEG-02` remains OPEN.)*
