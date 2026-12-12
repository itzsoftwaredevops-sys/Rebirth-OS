# REBIRTH OS — Pilot Operations v1.0: Phase 2.5 Firebase Compatibility & Rules Parity Audit

**Project:** `rebirth-os` (`https://rebirth-os.web.app`)  
**Plan Constraint:** Firebase Spark (free tier, `$0/month`)  
**Audited Files:** [`firebase.json`](file:///c:/Users/HP/Rebirth-OS/firebase.json), [`firebase/firestore.indexes.json`](file:///c:/Users/HP/Rebirth-OS/firebase/firestore.indexes.json), [`firebase/firestore.rules`](file:///c:/Users/HP/Rebirth-OS/firebase/firestore.rules), [`dist/assets/`](file:///c:/Users/HP/Rebirth-OS/dist/assets)

---

## 1. Firebase Spark Compatibility Check

| Check | Observed State | Status |
| :--- | :--- | :---: |
| Cloud Functions / Cloud Run / Blaze APIs | Zero functions, zero server routes, zero paid AI APIs, zero `firebase-admin` in client bundle | **PASS (Spark-Compatible)** |
| `firebase.json` headers & CSP | CSP restricts `script-src` / `frame-src` / `connect-src` cleanly with Google Fraud Defense (`www.google.com/recaptcha/`, `www.gstatic.com/recaptcha/`), `object-src 'none'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` | **PASS (Unchanged since `cb89110`)** |
| Production Bundle & Chunk Budget | `vite build` produces `30` emitted assets (`2,334` modules); largest chunks are `vendor-firebase-Cn6bENOa.js` (`478.51 KB`), `index-Bfe0qRCc.js` (`461.26 KB`), `vendor-charts-D7m_wwcg.js` (`386.58 KB`), `vendor-react-DebpuRoD.js` (`89.01 KB`), `AdminPages-DvLvlvE6.js` (`36.73 KB`); zero >500 kB chunk warnings | **PASS** |

---

## 2. Composite Index Verification (`firebase/firestore.indexes.json`)

All `20` composite indexes deployed on `cb89110` remain unchanged and cover every multi-field Firestore query in `fc3b21c`:
- Phase 2 admin lists (`adminListImpactRecords`, `adminListSupportTickets`, `adminListDisputes`) use single-field `orderBy('createdAt', 'desc')` queries, requiring **0 new composite indexes**.
- Phase 2 user queries (`listUserSupportTickets`, `listUserDisputes`, `listOrgPartnerApplications`) use single-field `where(..., '==', ...)` with in-memory `createdAt` sorting, requiring **0 new composite indexes**.
- Verified partner lookup (`listVerifiedPartners`) queries `where('verificationStatus', '==', 'VERIFIED')` and filters expiration in memory, requiring **0 new composite indexes**.

---

## 3. Rules Access-Call Budget & Backward Compatibility (`F-05`)

### 3.1 Firestore Rules Call Budget per Batch / Transaction
- `issuePassportForResource()` (5-doc `writeBatch`): uses `get`/`getAfter`/`existsAfter` across `users/{uid}`, `members/{uid}`, `passports/{id}`, and `publicPassports/{num}` (**4 distinct document paths**, deduplicated per request, well under Firestore's 20-call batch/transaction read limit).
- `appendCustodyEvent()` (5-doc `runTransaction` when `PUBLIC`): `<= 4` distinct rules document paths.
- `togglePassportVisibility()` (`runTransaction`): each event write to `publicPassports/{num}/events/{evId}` stays well within rules call limits, though transaction payload size should stay bounded (`limit(100)` read at `passportService.ts` L257, well below Firestore's 500-write transaction limit).

### 3.2 Backward Compatibility Matrix (`cb89110` vs `fc3b21c` — Finding `F-05`, P2)

| Deployment Combination | Compatibility Result | Technical Explanation |
| :--- | :---: | :--- |
| **`cb89110` Hosting + `cb89110` Rules** *(Current Live State)* | **COMPATIBLE** | Baseline verified live `v0.9.2`. |
| **`fc3b21c` Hosting + `cb89110` Rules** *(DANGER)* | **INCOMPATIBLE (BREAKS)** | `issuePassportForResource()` atomic `writeBatch` is rejected by `cb89110`'s non-`getAfter` `exists()`/`get()` rules; `DRAFT`/`SUBMITTED` partner applications fail under `cb89110`'s `== 'PENDING'` rule. |
| **`cb89110` Hosting + `fc3b21c` Rules** *(Safe Intermediate State)* | **COMPATIBLE** | `fc3b21c` rules still allow `'PENDING'` partner creation (`L415`), treat `reviewStatus`/`reviewedByUid` as optional on `impactRecords` create (`L447–448`), and evaluate `getAfter()`/`existsAfter()` identically on existing committed docs. |
| **`fc3b21c` Hosting + `fc3b21c` Rules** *(After `F-01`/`F-02` Fixes)* | **REQUIRED PAIR** | Both atomic passports and new admin workflows function end-to-end. |

**Operational Rule (`F-05`):** Rules **must** be deployed **before or together with** Hosting (`--only firestore:rules,hosting`). During rollback, revert **Hosting only** to `cb89110` and keep the new rules active while both client bundles might still exist in cached browser tabs.
