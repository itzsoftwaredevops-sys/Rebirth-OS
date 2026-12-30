# REBIRTH OS — Phase 3B.6: Public Privacy, Sanitization & Documentation Alignment (`D-1`, `D-2`, `G-1`–`G-4`)

**Date (UTC):** `2026-12-12T14:40Z`  
**Findings Covered:** `D-1` (`F04-1`), `D-2` (`F04-3`), `G-1` (`GOV-02`), `G-3` (`F04-6`), `G-4` (`LEG-02` section)  
**Target Environment:** Local working tree on `main` (`HEAD = 138c5c5747fe3b35d01a30861aba945d3dd9d3a3`)

---

## 1. Root Cause Summary (from Phase 3B.5)

1. **`D-1` (Missing Read-Time Sanitization):** [`passportService.ts`](../../../../src/services/passportService.ts) `getPublicPassportByNumber()` returned raw `publicPassports` title and `location` strings without calling `sanitizePublicResourceTitle()` / `sanitizePublicLocation()`, contradicting [`PILOT_CHARTER.md`](../PILOT_CHARTER.md) (`G-1`).
2. **`D-2` (Nigerian Location & Obfuscated PII Gaps):** [`privacy.ts`](../../../../src/domain/privacy.ts) missed Unicode normalization (`NFKC`), zero-width character obfuscation, Nigerian address terms (`GRA`, `Estate`, `Quarters`, `Flat`, `Shop`, `Plaza`, `Way`, `Junction`, `Opposite`, `Behind`, `Bldg`, `Block`), dot/slash phone variants, 2-decimal/DMS GPS coordinates, URLs, and `@handles`; backend Rules also lacked `@` rejection on `publicPassports/events.location` (`C-5`).
3. **`G-3` (`F04-6` Adoption Gap):** [`sanitizeFirestoreError()`](../../../../src/domain/privacy.ts#L91) was unused in `ResourceDetailPage`, `ImpactAnalyticsPage`, and `AdminInterviewsPage`.
4. **`G-4` (Privacy Policy Subsection):** [`PublicPages.tsx`](../../../../src/features/public/PublicPages.tsx#L394-L488) Privacy Policy draft lacked a dedicated Section 8 **Children & Vulnerable Users** notice for Nigerian pilot readiness review.

---

## 2. Implemented Remediation

- **Expanded PII Normalization & Detectors ([`src/domain/privacy.ts`](../../../../src/domain/privacy.ts#L19-L95)):**
  - Applied Unicode `NFKC` normalization and zero-width character stripping before scanning in `detectPublicPiiIndicators()`, `sanitizePublicResourceTitle()`, and `sanitizePublicLocation()`.
  - Added Nigerian address/street indicators (`gra`, `estate`, `quarters`, `qtrs`, `layout`, `extension`, `phase`, `flat`, `suite`, `shop`, `plaza`, `way`, `junction`, `opposite`, `behind`, `bldg`, `block`), dot/slash phone variants, 2+ decimal / space-separated / DMS GPS coordinate patterns, URLs, and `@handles`.
- **Read-Time & Admin Verification Sanitization ([`src/services/passportService.ts`](../../../../src/services/passportService.ts), [`src/services/adminService.ts`](../../../../src/services/adminService.ts)):**
  - Wired `sanitizePublicResourceTitle()` and `sanitizePublicLocation()` into `getPublicPassportByNumber()` (`passportService.ts`) and `sanitizePublicResourceTitle()` into `adminVerifyPassportIndependently()` (`adminService.ts`).
- **Firestore Rules Guard (`C-5`):** `publicPassports/events` Rules reject `'@'` in public custody `location` on direct SDK writes ([`firebase/firestore.rules`](../../../../firebase/firestore.rules#L414)).
- **Shared Error Sanitization (`G-3` / `F04-6`):** Adopted `sanitizeFirestoreError()` in [`ResourceDetailPage.tsx`](../../../../src/features/resources/ResourceDetailPage.tsx), [`ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx), and [`AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx).
- **Documentation & Draft Privacy Policy (`G-1`, `G-4`):** Reconciled [`PILOT_CHARTER.md`](../PILOT_CHARTER.md) L41 to accurately describe both write-time projection and read-time defensive sanitization; added **Section 8. Children & Vulnerable Users** on [`PublicPages.tsx`](../../../../src/features/public/PublicPages.tsx#L476) under explicit `DRAFT — NOT LEGALLY APPROVED` counsel review banner.

---

## 3. Verification & Open Operational Notes

- **Unit suite ([`tests/unit/publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts), [`tests/unit/passportProjection.test.tsx`](../../../../tests/unit/passportProjection.test.tsx)):** `5/5` privacy tests + `2/2` projection tests passed within `npm run test` (`84/84`, exit `0`).
- **Remaining Inherent Regex Boundary:** Client/read-time heuristics cannot deterministically strip every arbitrary human proper noun (`"Ibrahim's Laptop"`) without blocking legitimate equipment brand names; primary mitigation relies on structured City/State/Country selection, user consent wording, `@` backend blocking, and DSAR takedown procedures.
- **Status (`D-1`, `D-2`, `G-1`, `G-3`, `G-4`):** **`CLOSED (Local Verified)`**. *(External `LEG-01` / `LEG-02` Nigerian counsel approval & production deploy remain OPEN.)*
