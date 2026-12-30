# REBIRTH OS — Phase 3B: Public Passport Privacy & Error Hygiene (`F04-1`, `F04-3`, `F04-6`)

**Status:** **CLOSED (Local Code & Unit Tests Verified; Production Unchanged Until Authorized Deploy)**

## 1. Changes Implemented
- **PII Indicator Detection & Sanitization (`src/domain/privacy.ts`):**
  - `detectPublicPiiIndicators()`: Flags `EMAIL_ADDRESS`, `PHONE_NUMBER`, `GPS_COORDINATES`, `STREET_ADDRESS`, and `CONTACT_PROMPT` tokens.
  - `sanitizePublicResourceTitle()`: Scrubs accidental email addresses, phone digits, and contact prompts out of `resourceTitle` with `'Registered EEE Asset'` fallback.
  - `formatPublicLocation()` & `sanitizePublicLocation()`: Standardizes coarse `City, State/Region, Country` strings and strips street/plot markers, coordinates, emails, and phones.
  - `sanitizeFirestoreError()`: Extracted shared user-safe error mapper handling both JS SDK (`permission-denied`) and gRPC (`PERMISSION_DENIED`) codes alongside network/precondition failures (`F04-6`).
- **Validation & Service Projection (`src/validation/schemas.ts`, `src/services/passportService.ts`):**
  - Updated `resourceRegistrationSchema.title` and `custodyEventInputSchema.location` with strict Zod refinements rejecting PII tokens.
  - Applied `sanitizePublicResourceTitle` and `sanitizePublicLocation` consistently in `buildPublicPassportDoc()`, `buildPublicEventDoc()`, and `sanitizePublicPassport()`.
- **Structured UI Inputs (`src/features/passports/PassportDetailPage.tsx`):**
  - Replaced single free-text location box on the custody event form with structured **City**, **State / Region**, and **Country Code** fields formatted via `formatPublicLocation()`, and switched inline error display to `sanitizeFirestoreError()`.

## 2. Verification
- `tests/unit/publicPrivacy.test.ts`: **5/5 passing** (detection, redaction, location formatting/scrubbing, Zod rejections, error sanitization).
- `tests/unit/passportProjection.test.tsx`: **2/2 passing**.
