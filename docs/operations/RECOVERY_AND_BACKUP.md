# REBIRTH OS — Recovery, Backup & Spark Plan Continuity Guide

**Owner:** Byzantine Nexus NG  
**Plan:** Firebase Spark (Free Tier)

---

## 1. Explicit Spark Plan Backup Limitations

To maintain $0/month fixed cloud cost during the controlled pilot, REBIRTH OS remains on the **Firebase Spark Plan**, which has strict built-in limitations:

| Capability | Available on Spark? | Honest Reality & Mitigation |
| :--- | :---: | :--- |
| **Automated Scheduled Firestore Backups** | **No** | Managed Cloud Firestore scheduled backups and `gcloud firestore export` to Cloud Storage buckets require upgrading to the **Blaze** (pay-as-you-go) plan. **Do not claim automated backups exist on Spark.** |
| **Manual Application CSV Exports** | **Yes** | Organisations and admins can export documented recovery outcomes and impact records as CSV files directly from `/app/impact`. |
| **Git-Backed Infrastructure & Code Recovery** | **Yes** | All SPA source code, `firebase/firestore.rules`, `firebase/firestore.indexes.json`, and `firebase.json` are version-controlled in Git (`main`), enabling rapid rebuild and Hosting/rules redeployment. |
| **Point-in-Time Recovery (PITR)** | **No** | Requires Blaze plan; mitigated in pilot by append-only `auditLogs`, append-only `passports/{id}/events`, and soft status transitions (`CANCELLED`, `SUSPENDED`, `DELETION_REQUESTED`) rather than hard deletes. |

---

## 2. Manual Export & Continuity Procedures (Spark Pilot)

1. **Weekly Pilot Data Snapshot (Manual):**
   - Organisations export their impact ledger CSV from `/app/impact`.
   - Operator logs into Firebase Console → Firestore (`rebirth-os`) to verify document counts remain well within Spark daily quotas (`50k` reads / `20k` writes / `20k` deletes / `1 GiB` storage).
2. **Pre-Scale Blaze Backup Trigger:**
   - Once pilot validation succeeds and commercial billing is approved, upgrading to Blaze enables daily automated `gcloud firestore export` to a restricted GCS bucket in `europe-west1` and Firestore Point-in-Time Recovery (PITR).

---

## 3. Disaster Recovery & Firebase Project Recovery

1. **Frontend Hosting Corruption / Bad Release:**
   - Roll back directly in **Firebase Console → Hosting → Release history → Rollback** to any previous working release, OR redeploy a verified Git tag (`git checkout <tag> && npm run build && firebase deploy --only hosting --project rebirth-os`).
2. ** accidental Firestore Rules Regression:**
   - Re-deploy known-good rules from Git (`git checkout <verified-commit> -- firebase/firestore.rules && firebase deploy --only firestore:rules --project rebirth-os`).
3. **Firebase Project Ownership Continuity:**
   - Maintain at least **two** trusted Google Workspace/owner principals on the Google Cloud / Firebase project (`IAM & Admin`) with hardware/app 2FA enabled so loss of a single founder account never locks out project administration.

---

## 4. Data Retention & NDPA 2023 Policy

- **Active User & Organisation Profiles:** Retained while active.
- **Account Deletion (`DELETION_REQUESTED`):** Immediately blocks all protected reads/writes via `AuthGuard` and `isActiveUser()`. Operator completes manual PII scrub/deletion in Firebase Auth & `users/{uid}` while retaining anonymized append-only custody and audit entries where required for chain-of-custody integrity.
- **Custody Events & Audit Logs:** Append-only (`allow update, delete: if false`); never edited or purged by ordinary users.
