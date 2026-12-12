# REBIRTH OS v0.9.1 — Firebase App Check Configuration & Rollout Guide

**Status:** **`PENDING OPERATOR`**  
**Firebase Project:** `rebirth-os` (Spark Plan)  
**Target Provider:** Google **reCAPTCHA v3** (Standard Web Provider — no reCAPTCHA Enterprise required)

---

## 1. Current Implementation Status

| Component | State | Details |
| :--- | :---: | :--- |
| Web SDK Initialization (`src/infrastructure/firebase/client.ts`) | **Ready** | Calls `initializeAppCheck(app, { provider: new ReCaptchaV3Provider(siteKey), isTokenAutoRefreshEnabled: true })` **before** `getAuth(app)` and `getFirestore(app)` whenever `VITE_FIREBASE_APP_CHECK_SITE_KEY` is set. |
| Production Debug-Token Prevention | **Ready** | `FIREBASE_APPCHECK_DEBUG_TOKEN` assignment is guarded by `if (import.meta.env.DEV && config.enableAppCheckDebug)`, which Vite dead-code-eliminates from production builds. |
| Content Security Policy (`firebase.json`) | **Ready** | Updated `script-src`, `frame-src`, and `connect-src` for `https://www.google.com/recaptcha/`, `https://www.gstatic.com/recaptcha/`, and `https://recaptcha.google.com/recaptcha/` while preserving `object-src 'none'` and `frame-ancestors 'none'`. |
| Firebase Console Provider & Site Key | **Pending Operator** | Requires operator to register reCAPTCHA v3 site & secret keys in Google reCAPTCHA Admin + Firebase Console. |
| Production Enforcement (Firestore & Auth) | **Not Yet Enabled** | **Must NOT be enabled** until the site key is deployed and verified traffic metrics confirm no legitimate user lockout. |

---

## 2. Step-by-Step Operator Setup (reCAPTCHA v3)

### Step 1: Create a Standard reCAPTCHA v3 Key Pair
1. Open the Google reCAPTCHA Admin Console: https://www.google.com/recaptcha/admin/create
2. **Label:** `REBIRTH OS Production`
3. **reCAPTCHA type:** Select **Score based (v3)** *(do NOT select v2 checkbox or Enterprise)*.
4. **Domains:** Add:
   - `rebirth-os.web.app`
   - `rebirth-os.firebaseapp.com`
   - `localhost` *(for local development testing)*
5. Click **Submit** and copy both the **Site Key** (public) and **Secret Key** (private).

### Step 2: Register the App in Firebase App Check Console
1. Open Firebase Console → App Check: https://console.firebase.google.com/project/rebirth-os/appcheck/apps
2. Locate **REBIRTH OS Web** (`1:860389430816:web:bfb7fed1dccc0c8864ce45`) and click **Register**.
3. Select **reCAPTCHA v3**, paste the **Secret Key**, and set a token TTL (default `1 hour`). Click **Save**.
4. **Do NOT click Enforce yet.** Leave enforcement **Unenforced (Metrics Monitoring Only)** during rollout.

### Step 3: Configure Local Environment & Rebuild
1. Add the **public Site Key** (never the Secret Key!) to your gitignored `.env.local`:
   ```env
   VITE_FIREBASE_APP_CHECK_SITE_KEY=<your-recaptcha-v3-site-key>
   ```
2. For local `localhost` development against live Firebase (when needed), register a local debug token in Firebase Console (`Manage debug tokens`) and set `VITE_APP_CHECK_DEBUG_TOKEN=true` in `.env.local` only—never in `.env.production` or Git.
3. Rebuild and deploy Hosting (after operator approval):
   ```bash
   npm run build
   firebase deploy --only hosting --project rebirth-os
   ```

---

## 3. Safe Enforcement Rollout Procedure (Preventing Legitimate User Lockout)

**Lockout Risk:** If you enforce App Check on Cloud Firestore or Firebase Authentication *before* the updated frontend bundle with `VITE_FIREBASE_APP_CHECK_SITE_KEY` is deployed and cached users reload, every Firestore read/write and sign-in request from clients lacking a valid App Check token will be rejected with HTTP 403 / `appCheck/fetch-status-error`.

Follow this 3-stage rollout:
1. **Stage 1 — Deploy & Monitor (48–72 hours):** Deploy the build containing the reCAPTCHA v3 Site Key and updated CSP. Exercise all public, `/app`, and `/admin` routes, then inspect **Firebase Console → App Check → APIs** (`Cloud Firestore` and `Authentication`) to verify **Verified Requests > 95%** and zero unexpected unverified bursts from legitimate browsers.
2. **Stage 2 — Enforce Cloud Firestore:** Once verified metrics confirm legitimate traffic carries valid tokens, enable **Enforce** on **Cloud Firestore** first. Re-test public marketplace, QR passport lookup, login, and resource registration immediately.
3. **Stage 3 — Enforce Firebase Authentication:** Enable **Enforce** on **Firebase Authentication** (if supported on current Spark configuration and after verifying `auth` verified-request metrics).

---

## 4. Security Scope & Limitations

- **App Check is Abuse Resistance Only:** App Check helps protect Firebase backends from unauthorized scripts and automated traffic by attesting that requests originate from your authentic web app.
- **Not a Substitute for RBAC:** A malicious user operating inside a real browser with a valid App Check token still passes App Check. Authentication (`request.auth != null`), tenant isolation (`organisationId`), role checks (`SUPER_ADMIN`, `PLATFORM_ADMIN`, `isPartnerMember`), and immutable `auditLogs` **must always remain strictly enforced in `firebase/firestore.rules`**.
