# REBIRTH OS — Security Model

**Version:** 1.0  
**Enforcement:** Firebase Authentication + Cloud Firestore Security Rules (`firebase/firestore.rules`)

---

## 1. Security Invariants

1. **Authentication Gate:** All `/app/*` and `/admin/*` routes require an authenticated Firebase user. Protected Firestore reads and writes require `request.auth != null`.
2. **Active Account Gate:** Users with `users/{uid}.status == 'SUSPENDED'` are blocked from all protected writes and organisation reads in Firestore Security Rules.
3. **Tenant Isolation:** Every organisation-owned collection (`resources`, `passports`, `assessments`, `listings`, `transactions`, `impactRecords`, `auditLogs`) verifies active membership in `organisations/{orgId}/members/{request.auth.uid}` (`membershipStatus == 'ACTIVE'`).
4. **No Self-Privilege Escalation:**
   - Users creating their own `users/{uid}` profile are restricted to `platformRole == 'USER'` and `status == 'ACTIVE'`.
   - Users cannot modify their own `platformRole`, `status`, or another organisation's `verificationStatus`.
   - Only `SUPER_ADMIN` / `PLATFORM_ADMIN` can assign `INDEPENDENTLY_VERIFIED` or approve partner/organisation verifications.
5. **Append-Only Audit & Custody Trails:**
   - `passports/{passportId}/events/{eventId}` allows `create` by authorized actors and **denies `update` and `delete`** for all non-admin users.
   - `auditLogs/{logId}` allows `create` and **denies `update` and `delete`** for everyone.
6. **Public/Private Separation:**
   - Unauthenticated users may only read `listings` where `status == 'PUBLISHED'`, `passports` where `publicVisibility == 'PUBLIC'`, and public reference collections (`categories`, `countryConfigurations`).
   - Private contact info, identity documents, and financial negotiations must never be stored on public passport fields.
7. **Hazardous Material Safeguard:** Hazardous EEE triggers `SPECIALIST_REVIEW_REQUIRED` and cannot be auto-approved by client assessment rules or matched to unverified/non-hazardous partners.
8. **Credential Hygiene:** Service account keys, `.env` files, and admin credentials are never committed to Git or bundled into frontend builds.

---

## 2. Trusted Administrative Provisioning

- `SUPER_ADMIN` and `PLATFORM_ADMIN` privileges are provisioned exclusively via a trusted administrative process (Firebase Console / Admin SDK script run in a controlled operator environment, never via client signup).
- In Firestore Rules, `isPlatformAdmin()` checks `users/{request.auth.uid}.platformRole in ['SUPER_ADMIN', 'PLATFORM_ADMIN']` and `status == 'ACTIVE'`.

---

## 3. Audit Trail Coverage

Every sensitive operation writes an append-only `auditLogs` entry:
- Organisation creation & verification
- Member invitation & role changes
- Resource registration & lifecycle transitions
- Passport creation & custody transfer
- Partner verification
- Listing publication & transaction completion
- Account suspension & deletion request
