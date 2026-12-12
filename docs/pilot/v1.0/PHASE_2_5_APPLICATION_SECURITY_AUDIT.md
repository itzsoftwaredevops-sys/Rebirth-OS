# REBIRTH OS — Pilot Operations v1.0: Phase 2.5 Application Authorization & Business Logic Audit

**Audited Code:** [`src/App.tsx`](file:///c:/Users/HP/Rebirth-OS/src/App.tsx), [`src/features/auth/RouteGuards.tsx`](file:///c:/Users/HP/Rebirth-OS/src/features/auth/RouteGuards.tsx), [`src/features/admin/AdminPages.tsx`](file:///c:/Users/HP/Rebirth-OS/src/features/admin/AdminPages.tsx), [`src/services/adminService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/adminService.ts), [`src/services/supportService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/supportService.ts), [`src/services/partnerService.ts`](file:///c:/Users/HP/Rebirth-OS/src/services/partnerService.ts), [`src/features/partners/PartnersPage.tsx`](file:///c:/Users/HP/Rebirth-OS/src/features/partners/PartnersPage.tsx), [`src/features/marketplace/MarketplacePage.tsx`](file:///c:/Users/HP/Rebirth-OS/src/features/marketplace/MarketplacePage.tsx), [`src/features/passports/PassportDetailPage.tsx`](file:///c:/Users/HP/Rebirth-OS/src/features/passports/PassportDetailPage.tsx)

---

## 1. Route Guards & Navigation Boundaries
- `/app/*` routes require `AuthGuard` (unauthenticated users redirect to `/login`; unverified emails redirect to `/verify-email`; `SUSPENDED` or `DELETION_REQUESTED` profiles are blocked).
- `/admin/*` routes (including newly added `/admin/impact` and `/admin/support` in `src/App.tsx` and `AdminShellLayout.tsx`) require `AdminGuard` (`SUPER_ADMIN` or `PLATFORM_ADMIN`), backed at the database layer by `isPlatformAdmin()` in `firebase/firestore.rules`.
- **Unfinished Route Note (`F-06`, P3):** `/admin/config` continues to render static `AdminModulePage` informational text rather than persistent platform/country configuration editors.

---

## 2. Client-Side Enforcement vs Database Boundary Comparison

| Feature / Workflow | Application / Service Check | Firestore Security Rules Check | Boundary Assessment |
| :--- | :--- | :--- | :--- |
| **Support Ticket `internalNotes` Privacy (`F-01`)** | `listUserSupportTickets()` (`supportService.ts` L37) strips `internalNotes` in JS memory before returning tickets to `NotificationsPage`. | `supportTickets` `allow read` (`firestore.rules` L547–548) grants full document read to `resource.data.userUid == request.auth.uid`. | **BROKEN BOUNDARY (P1 — `F-01`):** Client-side field stripping does not stop direct Firestore SDK reads or browser Network payload inspection by the ticket submitter. |
| **Impact Record Review & Self-Approval (`G-01`)** | `AdminImpactReviewPage` disables button & `adminReviewImpactRecord()` throws if `actorUid === reviewerUid` (`adminService.ts` L307); requires `rationale.length >= 5` and integer weight `> 0`. | `impactRecords` `allow update` (`firestore.rules` L464–475) restricts updates to `isPlatformAdmin()`, blocks `APPROVED` / `INDEPENDENTLY_VERIFIED` when `auth.uid == actorUid`, and locks `verifiedWeightGrams == null` on `create`. | **STRONG BOUNDARY** for self-approval & privilege separation. Minor `P2` parity note: `reviewHistory` array & 5-char rationale length are service-enforced (`F-03`); `auditLogs` remains the immutable record. |
| **Partner 7-State Lifecycle (`G-06`)** | `adminTransitionPartnerStatus()` enforces `PARTNER_VERIFICATION_TRANSITIONS`, `reason.length >= 5` on `REJECTED`/`SUSPENDED`, non-self-approval (`submittedByUid === actorUid`), and sets 1-year expiry on `VERIFIED`. `listVerifiedPartners()` filters out expired/non-`VERIFIED` partners. | `partners` rules (`L409–438`) block org self-approval (`!isOrgMember(orgId)`), restrict org admins to `DRAFT`/`REJECTED`/`EXPIRED` → `DRAFT`/`SUBMITTED`, and preserve `verificationExpiresAt`. | **STRONG SECURITY BOUNDARY** against self-approval and unauthorised `VERIFIED` promotion. Minor `P2` parity note: rules allow admins to skip `UNDER_REVIEW` or omit `statusReason` via direct SDK (`F-03`). |
| **Hazardous EEE Marketplace Ban** | `marketplaceListingInputSchema` & `marketplaceService.ts` L30 reject `HAZARDOUS_DAMAGED`. | `listings` rule (`L345–362`) does not check `condition != 'HAZARDOUS_DAMAGED'`. | **CLIENT-ONLY (`F-03`, P2):** Must mirror `!('condition' in data && data.condition == 'HAZARDOUS_DAMAGED')` in `firestore.rules` for DB-layer enforcement. |
| **Passport Independent Verification (`F-02a`)** | `adminVerifyPassportIndependently()` (`adminService.ts` L213–246) uses sequential `updateDoc` + `.catch(() => undefined)` on `publicPassports`. | `isPlatformAdmin()` authorized on both collections. | **BROKEN ATOMICITY (P1 — `F-02a`):** Silent failure leaves public QR verification level out of sync with private record. |
| **Dispute Triage & Resolution (`G-05`)** | `adminResolveDispute()` requires `reason.length >= 5` before `RESOLVED`/`DISMISSED` and logs atomically via `writeBatch`. | `disputes` `allow update: if isPlatformAdmin()` (`L525`); `list` restricted to admin, reporter, or org member (`L511–517`). | **STRONG BOUNDARY** on role isolation; resolution rationale length is service-enforced only (`P2` minor). |

---

## 3. Error Handling & Information Leakage Review
- `ResourceDetailPage.tsx` L45–46 catches `issuePassportForResource()` failures with a fixed UI message (`'Failed to issue Digital Rebirth Passport.'`), avoiding raw SDK stack exposure.
- `PassportDetailPage.tsx` L94–99 & L109–113 renders `err instanceof Error ? err.message : ...` so users receive clear `PassportConflictError` and invalid-transition guidance; however (`F-04`, P2), if an ordinary user triggers Firestore `PERMISSION_DENIED` (e.g., clicking `Visibility:` toggle on an `INDEPENDENTLY_VERIFIED` passport, which isn't disabled in the UI at L148), raw Firebase error text is displayed instead of proactively disabling the button or mapping `permission-denied` codes cleanly.
- `AdminImpactReviewPage` & `AdminSupportDisputesPage` display user-friendly `AlertBanner` messages on error and render only inside `AdminGuard`.
