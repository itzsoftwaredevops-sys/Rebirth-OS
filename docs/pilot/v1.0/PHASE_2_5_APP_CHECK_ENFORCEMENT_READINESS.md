# REBIRTH OS — Pilot Operations v1.0: Phase 2.5 App Check Enforcement Readiness

**Firebase Project:** `rebirth-os` (`1:860389430816:web:bfb7fed1dccc0c8864ce45`)  
**Provider:** Google Cloud **Fraud Defense (reCAPTCHA Enterprise)** (`ReCaptchaEnterpriseProvider`)  
**Current Verified Status:** **`TOKEN VERIFIED` (Monitoring Active — Enforcement Intentionally OFF)**  
**Source Code Status:** [`src/infrastructure/firebase/client.ts`](file:///c:/Users/HP/Rebirth-OS/src/infrastructure/firebase/client.ts#L34-L76) **unchanged** between live `cb89110` and `fc3b21c`.

---

## 1. Integration & Runtime Verification

| Check | Observed Implementation | Result |
| :--- | :--- | :---: |
| Initialization Ordering | `initAppCheckBeforeServices(app)` executes inside `getFirebaseServices()` (`client.ts` L64) **before** `getAuth(app)` (L65) and `getFirestore(app)` (L66). | **VERIFIED** |
| Provider & Refresh | Uses `new ReCaptchaEnterpriseProvider(config.appCheckSiteKey)` with `isTokenAutoRefreshEnabled: true` (`client.ts` L50–53). | **VERIFIED** |
| Debug Token Exclusion | Debug token assignment is strictly guarded behind `if (import.meta.env.DEV && config.enableAppCheckDebug)` (`client.ts` L44), stripped by Vite tree-shaking in production `dist/` bundles. | **VERIFIED** |
| Site Key Storage | Configured via untracked `.env.local` (`VITE_FIREBASE_APP_CHECK_SITE_KEY`), excluded from git (`git grep` clean). | **VERIFIED** |
| Live Token Exchange (Historical `cb89110`) | Documented live Playwright Chromium check (`2026-12-12T07:48:50Z` in `V0.9.2_APP_CHECK_READINESS.md`) recorded `HTTP 200` on `recaptcha/enterprise.js` and `:exchangeRecaptchaEnterpriseToken` with `0` console errors. | **`TOKEN VERIFIED` (Reported)** |
| Console Enforcement State | **Unenforced** on Cloud Firestore and Firebase Authentication while traffic is monitored. | **OFF (Intentional)** |

---

## 2. Why App Check Enforcement Must Remain OFF Today

1. **Monitoring Window Incomplete:** Firebase Console → **App Check → APIs** telemetry requires **48–72 hours** of representative client sessions confirming **Verified Requests > 95%** before toggling enforcement.
2. **Dutse / Jigawa Connectivity Risk:** Intermittent 3G/4G cellular networks, corporate proxies, or privacy-hardened mobile browsers (e.g., Brave/ad-blockers blocking `google.com/recaptcha` scripts) can drop Fraud Defense attestation requests and cause silent Firestore `permission-denied` lockouts if enforced prematurely.
3. **Auth vs Firestore Staged Sequence:** When the monitoring gate passes, enable **Enforce** on **Cloud Firestore** first and smoke-test public passport QR lookup (`/passport/:number`), marketplace discovery, and authenticated saves before considering **Firebase Authentication** enforcement.
4. **Rollout / Emergency Un-Enforce Procedure:** If legitimate pilot participants experience rejected reads/writes after enabling enforcement, immediately toggle **Cloud Firestore → Unenforce** in **Firebase Console → App Check → APIs** (takes effect within seconds–minutes without a Hosting redeploy) while diagnosing client telemetry.
5. **Security Boundary Reminder:** Even once enforced, App Check only attests the client origin/bot score and never replaces `firebase/firestore.rules`, Firebase Auth, or role-based tenancy.
