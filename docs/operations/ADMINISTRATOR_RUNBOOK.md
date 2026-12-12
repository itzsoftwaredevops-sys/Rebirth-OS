# REBIRTH OS — Administrator Runbook

**Audience:** Authorized `SUPER_ADMIN` & `PLATFORM_ADMIN` Operators  
**Admin Console URL:** https://rebirth-os.web.app/admin

---

## 1. Administrator Access Provisioning & Recovery (`SUPER_ADMIN`)

Client signup and organisation invitations **never** grant `SUPER_ADMIN` or `PLATFORM_ADMIN`.

### Recovery / Initial Provisioning via Trusted Firebase Console
1. Sign into https://console.firebase.google.com/project/rebirth-os/firestore/databases/-default-/data using an authorized Firebase Project Owner account.
2. Open `users/{targetUid}`.
3. Verify `status` is `"ACTIVE"` and set `platformRole` (`string`) to `"SUPER_ADMIN"` (or `"PLATFORM_ADMIN"`).
4. Have the operator sign out and back in (or hard-refresh `/app`).
5. **Account Lockout Recovery:** If a `SUPER_ADMIN` loses password access, send a reset via Firebase Console → Authentication → Users → **Reset password**, or promote a verified backup founder UID via Console.

---

## 2. Routine Administrative Operations

| Task | Route | Required Role | Exact Procedure & Safeguards |
| :--- | :--- | :---: | :--- |
| **Account Suspension / Reactivation** | `/admin/users` | `PLATFORM_ADMIN` / `SUPER_ADMIN` | Click **Suspend** (sets `users/{uid}.status = 'SUSPENDED'`, immediately blocking all Firestore reads/writes and `/app` access) or **Reactivate**. Writes `USER_SUSPENDED` / `USER_STATUS_UPDATED` audit log. |
| **Organisation Verification** | `/admin/organisations` | `PLATFORM_ADMIN` / `SUPER_ADMIN` | Verify legal entity details against CAC/institutional records, then click **Approve** (`VERIFIED`) or **Reject**. |
| **Recovery Partner Verification** | `/admin/partners` | `PLATFORM_ADMIN` / `SUPER_ADMIN` | Inspect `partnerType`, `serviceRegions`, `handlesHazardous`, and `permitReference`. **Mandatory Rule:** Never approve `handlesHazardous: true` without verifying active NESREA / state environmental permits. Click **Verify (1 yr)** to set `verificationStatus: 'VERIFIED'` and a 1-year `verificationExpiresAt`. |
| **Passport Independent Verification** | `/admin/passports` | `PLATFORM_ADMIN` / `SUPER_ADMIN` | Review supporting custody evidence references. Only after verifying credible documentation, click **Mark Independently Verified** (updates `passports/{id}` and `publicPassports/{num}`). |
| **Marketplace Moderation** | `/admin/marketplace` | `PLATFORM_ADMIN` / `SUPER_ADMIN` | Review flagged or test listings (e.g. `[E2E TEST]`); click **Suspend Listing** (`status: 'CANCELLED'`). |
| **Organisation Membership Removal** | `/app/users` or Console | `ORGANIZATION_ADMIN` / `PLATFORM_ADMIN` | Remove or set `membershipStatus: 'REMOVED'` on `organisations/{orgId}/members/{uid}`. |
| **Support Tickets & Disputes** | `/admin/support` | `PLATFORM_ADMIN` / `SUPER_ADMIN` | Triage open `/contact` tickets (internal review notes stay hidden from users) and resolve/dismiss disputed marketplace transactions with mandatory rationale. |
| **Impact Record Verification** | `/admin/impact` | `PLATFORM_ADMIN` / `SUPER_ADMIN` | Review recovery weight evidence, approve (`INDEPENDENTLY_VERIFIED` + `verifiedWeightGrams`), request correction, or reject (`PENDING_REVIEW` exclusion). Self-approval is blocked. |
| **DSAR & Account Deletion (Spark Manual SLA)** | `/admin/users` + `/admin/support` | `SUPER_ADMIN` | Follow [DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md](./DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md) weekly for `DELETION_REQUESTED` users and privacy/access tickets. |
| **Global Audit Review** | `/admin/audit` | `PLATFORM_ADMIN` / `SUPER_ADMIN` | Inspect append-only `auditLogs` sorted by UTC timestamp. |
