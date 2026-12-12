# REBIRTH OS — Security & Operational Incident Response Runbook

**Owner:** Byzantine Nexus NG  
**Applies To:** `rebirth-os` (`https://rebirth-os.web.app`, Firebase Spark Plan)

---

## 1. Compromised Administrator Response (`SUPER_ADMIN` / `PLATFORM_ADMIN` / `ORGANIZATION_ADMIN`)

1. **Contain Immediately:**
   - Open Firebase Console → Authentication → Users (`https://console.firebase.google.com/project/rebirth-os/authentication/users`) → locate the compromised UID → click **Disable account** (revokes sign-in immediately).
   - Open Firestore → `users/{uid}` → set `status` to `"SUSPENDED"` and reset `platformRole` to `"USER"` (blocks all Firestore Security Rules writes immediately, even for existing short-lived ID tokens).
2. **Audit Damage:** Inspect `/admin/audit` (or Firestore `auditLogs` filtered by `actorUid == compromisedUid`) to review every mutation performed during the exposure window.
3. **Remediate:** Revert unauthorized verification approvals (`organisations`, `partners`, `passports`) or listing changes; rotate operator Google account password & enforce hardware/app 2FA on the Firebase project owner account.
4. **Never Bypass Audit Logs:** Document findings cleanly; `auditLogs` remain immutable.

---

## 2. Suspected Fraudulent Recovery Records or Hazardous Misrouting

1. **Freeze Asset / Passport:** Locate the resource/passport in `/admin/passports` and flag/suspend the associated resource or listing in `/admin/marketplace`.
2. **Verify Verification Tier:** Confirm the record has **never** been promoted to `INDEPENDENTLY_VERIFIED` unless verified evidence exists.
3. **Quarantine Partner:** In `/admin/partners`, set the suspect partner's `verificationStatus` to `"REJECTED"` or `"SUSPENDED"` to immediately exclude them from partner matching.
4. **Safety Escalation:** If hazardous WEEE (damaged lithium-ion batteries, CRTs, mercury lamps) was routed to an unverified handler, contact the asset owner and partner immediately to halt physical transport and redirect to a NESREA-licensed recycler.

---

## 3. Marketplace Disputes (`/admin/transactions`)

1. Participant triggers `Mark DISPUTED` in `/app/transactions`, writing an open record in `disputes`.
2. Platform Admin reviews transaction state, custody timeline, and evidence references in `/admin/transactions` and `/admin/passports`.
3. Resolution is recorded in `disputes` and `auditLogs`; fraudulent actors are suspended via `/admin/users`.

---

## 4. Accidental Data Exposure

1. **Public Passport Exposure:** Toggle the passport to `PRIVATE` in `/app/passports/:passportId` (deletes `publicPassports/{passportNumber}` immediately) or delete the projection from `publicPassports` as `PLATFORM_ADMIN`.
2. **Public Listing Exposure:** Suspend the listing in `/admin/marketplace` (`status: 'CANCELLED'`).
3. **Credential / Key Exposure:** If any private credential or Google account credential is ever leaked, revoke/rotate immediately in Google Cloud / Firebase Console and review `auditLogs`. *(Note: the Firebase Web `apiKey` in frontend code is public by design and governed by Firestore Rules + App Check, not secrecy.)*

---

## 5. Security Incident Reporting & Escalation

- **Triage Window:** Acknowledge reported security issues within 24 hours; contain confirmed P0/P1 tenant-isolation or credential incidents immediately.
- **Regulatory Notification:** For any verified breach involving personal data of Nigerian residents, assess notification duties under the **Nigeria Data Protection Act (NDPA) 2023** (NDPC reporting timelines) with legal counsel.
- **Post-Incident Review:** Add a regression test in `tests/security/firestore.rules.test.ts` or `tests/unit/` before closing any security incident.
