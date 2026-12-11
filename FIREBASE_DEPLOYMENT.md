# REBIRTH OS — Firebase Spark Deployment Guide

**Version:** 1.0  
**Target Plan:** Firebase Spark (Free Tier)  
**Proposed Subdomain:** `https://rebirth-os.web.app` *(verify availability during Firebase project creation)*

---

## 1. Spark Plan Architecture Guardrails

To operate reliably within Firebase Spark quotas:
- Use **Firebase Hosting**, **Firebase Authentication** (Email/Password), and **Cloud Firestore** only.
- Do **not** deploy Cloud Functions, Cloud Run, paid Cloud Storage uploads, or paid AI APIs.
- Paginate all Firestore list queries (`limit(20)` + cursor), cache reads via TanStack Query, and avoid unnecessary realtime listeners.

---

## 2. Local Development (Firebase Emulator Suite)

1. Copy `.env.example` to `.env.local` and keep `VITE_USE_FIREBASE_EMULATORS=true`.
2. Ensure **Java 11+** is installed on `PATH` (required by Firebase Firestore Emulator).
3. Start emulators:
   ```bash
   firebase emulators:start
   ```
4. Start the Vite dev server:
   ```bash
   npm run dev
   ```

---

## 3. Production Deployment Sequence (Phase 8)

1. Create a Firebase project in the Firebase Console and confirm the **Spark** plan.
2. Register a Web App and copy public web SDK config into local `.env.local` (never commit `.env.local`).
3. Enable **Authentication → Email/Password**.
4. Create **Cloud Firestore** in production mode (recommended region: `europe-west1` or nearest low-latency region for Nigeria).
5. Copy `.firebaserc.example` to `.firebaserc` with your project ID.
6. Deploy Firestore rules and indexes first:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
7. Run quality gates and build:
   ```bash
   npm run typecheck
   npm run test
   npm run build
   ```
8. Deploy Hosting:
   ```bash
   firebase deploy --only hosting
   ```
9. Run production smoke tests (public routes, auth flow, tenant isolation, public passport QR view).
