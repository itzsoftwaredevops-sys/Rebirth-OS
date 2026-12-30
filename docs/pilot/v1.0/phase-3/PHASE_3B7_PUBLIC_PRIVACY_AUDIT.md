# REBIRTH OS — Phase 3B.7: Public Privacy, Regex Sanitisation & Error Handling Audit

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Findings Audited:** `D-1` (`F04-1`), `D-2` (`F04-3`), `G-1` (`GOV-02`), `G-3` (`F04-6`), `G-4` (`LEG-02` draft), plus empirical probes `ADV-6`, `DOM_P1`–`DOM_P5`

---

## 1. Verified Core Controls

- **Allowlist Public Projection:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L414-L513) enforces `allow list: if false` and `keys().hasOnly(...)` on `publicPassports` and `publicPassports/events` (excluding `ownerUid`, `actorUid`, `organisationId`, `notes`, `evidenceReference`).
- **Read-Time Sanitization (`D-1`):** [`passportService.ts`](../../../../src/services/passportService.ts#L307-L348) `getPublicPassportByNumber()` now invokes `sanitizePublicResourceTitle(data.resourceTitle)` (L326) and `sanitizePublicLocation(ev.location)` (L342) defensively at read time.
- **Unicode Normalization & Nigerian Address Detection ([`src/domain/privacy.ts`](../../../../src/domain/privacy.ts#L1-L86)):** `NFKC` + zero-width strip neutralizes `u\u200bser@company.ng`, and `STREET_ADDRESS_PATTERN` catches `gra`, `estate`, `quarters`, `qtrs`, `layout`, `extension`, `phase`, `flat`, `suite`, `shop`, `plaza`, `way`, `junction`, `opposite`, `behind`, `bldg`, `block`.
- **Documentation & Legal Draft Honesty (`G-1`, `G-4`):** [`PILOT_CHARTER.md`](../PILOT_CHARTER.md) aligns with actual write+read behavior; [`PublicPages.tsx`](../../../../src/features/public/PublicPages.tsx#L398-L483) retains explicit `DRAFT — NOT LEGALLY APPROVED — EXTERNAL COUNSEL REVIEW REQUIRED` banners across Privacy Policy (including Section 8 **Children & Vulnerable Users**) and Terms of Service.

---

## 2. Empirically Reproduced Privacy & Error-Handling Gaps

| Finding ID | Component / Lines | Reproduced Defect | Empirical Test / Input Result |
| :---: | :--- | :--- | :--- |
| **`ADV-6`** | [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L436,L480) & [`passportService.ts`](../../../../src/services/passportService.ts#L328-L329) | Rules `!matches('.*@.*\\..*')` only blocks single-line `.*@.*\..*` on `resourceTitle`/`location`. Multiline `\n` strings, `@handle` without a dot, phone numbers, and unsanitized `manufacturer`/`model` pass Rules; `getPublicPassportByNumber()` returns `manufacturer`/`model` raw. | Emulator `P6a` (`'@abdul_dutse\nleak@example.com +2348031234567'`) -> **`ALLOWED`**; `P6b` (phone/email/street in `manufacturer`/`model`) -> **`ALLOWED`** |
| **`DOM_P3`** | [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts#L4,L72) | `GPS_COORD_PATTERN` lacks case-insensitive `i` flag on DMS `[NS]`, and `sanitizePublicLocation()` does not strip `SOCIAL_HANDLE_PATTERN` explicitly (`DOM_P1` only dropped `@abdul_dutse` because segment count `> 3` triggered `.slice(-3)`). | `sanitizePublicLocation("11°45'22\"n 9°20'15\"e, Dutse")` -> **`"11°45'22\"n 9°20'15\"e, Dutse"`** (unredacted) |
| **`DOM_P4`** | [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts#L38-L53) | `sanitizePublicResourceTitle()` strips emails, URLs, phones, handles, and contact prompts, but omits `GPS_COORD_PATTERN` and street/estate tokens (`STREET_ADDRESS_PATTERN`). | `sanitizePublicResourceTitle('Dell Laptop at Plot 14 GRA 11.7562, 9.3389')` -> **`"Dell Laptop at Plot 14 GRA 11.7562, 9.3389"`** (unredacted) |
| **`DOM_P5`** | [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts#L91-L115) | `sanitizeFirestoreError()` checks `permission-denied`, `unavailable`/`network`/`offline`, `aborted`/`failed-precondition`, `firebaseerror`, `firestore (`, then falls through to **`return msg;` (L114)** — leaking internal project IDs/paths on Firestore index errors or unprefixed SDK errors. | `sanitizeFirestoreError(new Error('The query requires an index... project/rebirth-os/...'), 'Safe fallback')` -> returned raw internal console URL containing `project/rebirth-os` |
| **Non-Regex Boundary** | General architecture | Proper nouns/personal names (`"Ibrahim's Laptop"`) remain outside deterministic regex redaction on both read and write. | Inherent architectural limit requiring UI guidance + DSAR takedown |

---

## 3. Privacy Compliance Reminder
Passing regex unit tests does **not** establish NDPA 2023 / GAID 2025 compliance; external legal counsel sign-off (`LEG-01`, `LEG-02`, `LEG-04`, `LEG-05`) remains an open P0/P1 gate.
