# REBIRTH OS — Pilot Operations v1.0: Phase 2.5 Deployment & Rollback Plan

**Current Live Release:** `cb89110` (`https://rebirth-os.web.app`, project `rebirth-os`, Spark plan)  
**Pre-Deployment Security Gate Status (`2026-12-12T10:12:00Z`):** **`PASSED — READY FOR CONTROLLED DEPLOYMENT`** *(Both P1 blockers `F-01` and `F-02` closed and verified; live rollout requires explicit operator authorization).*

---

## 1. Completed Pre-Deployment Gates (`2026-12-12T10:12:00Z`)

1. **`F-01` Closed (P1 Security):** `supportTickets.internalNotes` isolated into admin-only `supportTickets/{ticketId}/privateNotes/{noteId}` subcollection (`firebase/firestore.rules` L557–563), parent-doc writes blocked & cleaned via `deleteField()`, verified in Emulator Scenario `M`.
2. **`F-02` Closed (P1 Atomicity & Verification):** `adminVerifyPassportIndependently()` refactored to atomic `runTransaction` (`adminService.ts`), `PRIVATE → PUBLIC` rules `allow get` + exact-copy event republish + zero-orphan public event deletion implemented (`firebase/firestore.rules`, `passportService.ts`), and real Emulator Scenarios `K` + `E` passing (`19/19`).
3. **`F-03` & `F-04` Partial Hardening Applied:** `HAZARDOUS_DAMAGED` DB ban verified on `listings` (Scenario `F`) and `PassportDetailPage.tsx` locks controls on `INDEPENDENTLY_VERIFIED` passports for non-admins.
4. **Full Verification Gate Executed:** `typecheck` (`0`), `test` (`59/59`), `test:rules` (`19/19`), `build` (`0`), `audit` (`0` vulns). Operator still must confirm `VITE_FIREBASE_APP_CHECK_SITE_KEY` is loaded in `.env.local` before the deploy build.

---

## 2. Deployment Order (When Explicitly Authorized After Remediation)

Because `fc3b21c` Hosting is **NOT backwards-compatible** with `cb89110` Firestore Rules (`F-05`):

1. **Step 1 — Coupled Rules + Hosting Release (or Rules-First):**
   - Deploy `firebase deploy --only firestore:rules,hosting --project rebirth-os` (do **not** deploy `hosting` before `firestore:rules`).
   - Do **not** change `firestore.indexes.json`, Firebase billing plan, or App Check enforcement in the same release step.
2. **Step 2 — Immediate Post-Deployment Verification:**
   - Run read-only Playwright smoke test: `npx playwright test -g "Public routes, unauthenticated redirects, and mobile viewport responsiveness"` (`0` console/page/5xx errors).
   - Verify CSP & HTTP security headers on `https://rebirth-os.web.app`.
   - Sign in with a dedicated non-`SUPER_ADMIN` test account (or clean pilot admin test) to verify: App Check `HTTP 200` on `:exchangeRecaptchaEnterpriseToken`, resource registration, atomic passport issuance, `/passport/:number` QR lookup, `/admin/impact` queue load, `/admin/support` triage, and zero `[E2E TEST]` public listing pollution.

---

## 3. Emergency Rollback Procedure (`< 5 Minutes`, Preserving Rules Safety)

If regression or elevated Firestore permission errors occur after deploying the remediated release:

1. **CRITICAL RULE (`F-05`):** Roll back **Firebase Hosting ONLY** using Firebase Console (**Hosting → Release history → `cb89110` release → Rollback**) so live traffic immediately returns to the last verified `cb89110` frontend bundle.
2. **DO NOT immediately roll back `firestore.rules` to `cb89110`** while any user may hold cached Phase 2 JS chunks (because `cb89110` Rules accept `cb89110` Hosting writes cleanly while maintaining the stricter `F-01` private-note and `F-02` atomic/partner protections).
3. Verify `https://rebirth-os.web.app` loads `cb89110` cleanly with `0` console errors and `HTTP 200` on App Check token exchange.
4. Log incident timing, error signatures, and rollback timestamp in `docs/releases/`.
