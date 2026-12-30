# REBIRTH OS — Phase 3A Workstream D: Firebase App Check Monitoring Audit

**Audit Date (UTC):** `2026-12-12T13:05Z`  
**Overall Workstream Status:** **`NOT VERIFIED` — P1 Pre-Enforcement Blocker**  
**App Check Provider:** Google Cloud Fraud Defense (`ReCaptchaEnterpriseProvider`)  
**Current Console Enforcement State:** **OFF (Confirmed — Must Remain OFF Today)**

---

## 1. Seven-Point App Check Telemetry Evaluation

| Question | Observed Evidence | Status | Finding |
| :--- | :--- | :---: | :--- |
| **1. What telemetry is available?** | Codebase initializes `ReCaptchaEnterpriseProvider` cleanly before Auth/Firestore ([`client.ts`](../../../../src/infrastructure/firebase/client.ts#L34-L76)). Point-in-time headless Chromium traces confirmed `HTTP 200` on `recaptcha/enterprise.js`, `anchor`, `reload`, and `:exchangeRecaptchaEnterpriseToken` on `2026-12-12T07:48:50Z` (`cb89110`) and `2026-12-12T12:02:29Z` (`2feb021`). **Zero Firebase Console App Check metrics exports exist in the repository.** | **`PARTIALLY VERIFIED`** | Runtime token minting works in headless desktop Chrome; historical Console aggregate metrics are absent (`APP-01`). |
| **2. Can verified and unverified requests be distinguished?** | Only inside **Firebase Console → App Check → APIs → Cloud Firestore / Authentication** metrics charts (requires operator Console inspection; not exported in git or readable via Spark CLI). | **`NOT VERIFIED`** | No exported Console verified/unverified request breakdown is on file. |
| **3. Does available evidence cover all relevant pilot devices?** | **No.** All recorded live checks used desktop Playwright Chromium (`1280×800` / `375×812` viewport emulation) plus one operator desktop Brave session (`12:18:42Z`). Zero physical Nigerian mobile device checks exist (Android Chrome, iOS Safari, low-end phones, privacy browsers with Shields blocking `google.com/recaptcha`, cellular 3G/4G in Dutse/Jigawa). | **`NOT VERIFIED`** | Unsupported/shielded browser telemetry gap (`APP-02`). Notice the operator's own desktop Brave screenshot showed Shields icon active (`3` blocked trackers/scripts)—risk of mobile ad-blockers stripping `recaptcha/enterprise.js` must be measured empirically! |
| **4. Is the 48–72-hour observation period documented?** | **No.** `2feb021` deployed at `2026-12-12T11:34:17Z` (~2 hours before this Phase 3A audit); zero 48–72h window has elapsed or been logged. | **`NOT VERIFIED`** | Observation window has barely started (`APP-01`). |
| **5. Can the `> 95%` verified-requests threshold actually be calculated today?** | **No.** Without Firebase Console total-requests vs. verified-requests counts across >= 48–72h of representative sessions, the `> 95%` ratio **cannot be calculated**. | **`NOT VERIFIED`** | Threshold unproven. |
| **6. Is unknown or unsupported client traffic accounted for?** | **No.** Unauthenticated crawler traffic, legacy browser sessions, or strict corporate/mobile firewalls blocking `www.gstatic.com/recaptcha/` are not yet quantified in Console metrics; furthermore, cold-start Playwright runs saw 10s Firestore WebChannel handshakes (`task-1591`, `task-1603`). | **`NOT VERIFIED`** | Premature enforcement could lock out legitimate rural mobile pilot participants. |
| **7. Should Cloud Firestore be evaluated before Authentication enforcement?** | **Yes.** Cloud Firestore should always be monitored and evaluated for **Enforce** *before* Firebase Authentication, because Firestore enforcement protects all database reads/writes while allowing public fallback telemetry to stabilize before risking sign-in lockouts. | **`VERIFIED` (Rollout Strategy)** | Strategy documented in [`PHASE_2_5_APP_CHECK_ENFORCEMENT_READINESS.md`](../PHASE_2_5_APP_CHECK_ENFORCEMENT_READINESS.md). |

---

## 2. Gate Decision

- **Gate Status:** **`NOT VERIFIED` (Do NOT enable App Check enforcement).**
- **Closure Evidence Required:**
  1. Run a structured multi-device test pass across target Dutse/Nigerian Android, iOS, desktop, and cellular connections.
  2. Export/screenshot **Firebase Console → App Check → APIs** metrics covering a documented `48–72h` pilot pre-launch window proving `Verified Requests > 95%` for Cloud Firestore before enabling **Enforce** on Cloud Firestore (then evaluate Firebase Authentication separately).
