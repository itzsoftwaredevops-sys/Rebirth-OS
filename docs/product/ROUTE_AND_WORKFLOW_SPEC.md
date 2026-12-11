# Route Map & Core Workflow Specification

**Project:** REBIRTH OS (Byzantine Nexus NG)  
**Architecture:** Client-rendered React + TypeScript + Vite SPA (React Router)

---

## 1. Public Website Routes (Unauthenticated Access)

| Route | Page | Key Functional Requirements |
| :--- | :--- | :--- |
| `/` | Home | Value proposition, 4 core innovations overview, SDG 12 alignment, honest status banner (no fabricated metrics), primary CTAs |
| `/about` | About REBIRTH OS | Byzantine Nexus NG mission, social enterprise model, Nigeria-first / international vision |
| `/how-it-works` | How It Works | Step-by-step lifecycle from resource registration → assessment → DRP → partner match → verified recovery |
| `/solutions` | Solutions | Tailored workflows for Individuals, SMEs/Corporates, Institutions/Universities, and Recovery Partners |
| `/marketplace` | Circular Marketplace | Browse/search/filter **published** listings only (category, location, condition); never exposes private org records |
| `/marketplace/:listingId` | Listing Detail | Public listing metadata, condition, currency-formatted price, passport link, sign-in prompt to enquire |
| `/impact` | Impact | Transparent impact methodology, separation of estimated vs. verified metrics, only documented aggregate totals (zero fabricated figures) |
| `/partners` | Partner With Us | Verification criteria for repairers, refurbishers, and NESREA-licensed recyclers; onboarding CTA |
| `/pricing` | Pricing | Configurable tier overview clearly marked `Pilot Free` until pricing & terms are validated; upfront fee transparency principle |
| `/contact` | Contact | Support/partnership enquiry form with Zod validation and consent notice |
| `/faq` | FAQ | Answers on EEE eligibility, data wiping responsibility, DRP verification levels, hazardous handling, and fees |
| `/privacy` | Privacy Policy | NDPA 2023-aligned data minimization, public passport redaction policy, and account deletion rights |
| `/terms` | Terms of Service | Platform coordination role, no guaranteed recovery value/buyer availability, hazardous material rules |
| `/passport/:passportNumber` | Public Passport View | QR-resolved public DRP showing asset description, current lifecycle status, verification badge, and sanitized custody timeline (no PII/contact/financial secrets) |
| `/auth/login` | Login | Email/password sign-in; generic error messages preventing account enumeration |
| `/auth/register` | Register | Account creation, country/locale selection, Terms/Privacy consent, email verification trigger |
| `/auth/forgot-password` | Password Recovery | Firebase password reset flow with non-enumerating confirmation message |
| `/auth/verify-email` | Email Verification | Verification status check & resend trigger |

---

## 2. Authenticated Application Routes (`/app/*`)

Protected by `AuthGuard` (unauthenticated users redirect to `/auth/login`; suspended users see a dedicated suspension notice).

| Route | Module | Primary Workflows |
| :--- | :--- | :--- |
| `/app` | Overview Dashboard | Active-organisation switcher, KPI cards (registered, awaiting assessment, active recoveries, completed verified outcomes), quick actions |
| `/app/resources` | My Resources | Paginated resource inventory, status/category filters, search, quick links to assess or view passport |
| `/app/resources/new` | Register Resource | Multi-section Zod-validated form capturing all mandatory Section 4.5 fields + ownership declaration + consent timestamp |
| `/app/resources/:resourceId` | Resource Detail | Full metadata, assessment history, DRP link, listing creation, lifecycle transitions |
| `/app/passports` | Digital Rebirth Passports | List/search passports, generate DRP for accepted resource, render downloadable QR code, inspect hash-chained custody timeline |
| `/app/passports/:passportId` | Passport Detail | Full custody log, append custody event form (role-gated), verification level badges, public QR preview |
| `/app/assessments` | Resource Assessment | Run deterministic rules-based assessment, inspect score/reasons/missing info/safety warnings, flag specialist review |
| `/app/marketplace` | Marketplace | Authenticated browse, create/manage seller listings, submit enquiries and structured offers |
| `/app/transactions` | Orders & Transactions | Track `DRAFT → PUBLISHED → RESERVED → IN_NEGOTIATION → AGREED → COMPLETED` (plus `CANCELLED`, `EXPIRED`, `DISPUTED`), dispute reporting |
| `/app/recovery` | Recovery Tracking | Active recovery requests, custody handovers, partner confirmations, completion evidence logging |
| `/app/partners` | Recovery Partners | Directory of verified partners, transparent match scores with explanations, filter by capability/region/safety eligibility |
| `/app/impact` | Impact Analytics | Charts (Recharts) separating estimated vs. measured vs. verified weights, outcome breakdown, CSV export |
| `/app/notifications` | Notifications | In-app notification center (invitations, custody updates, transaction state changes, verification alerts) |
| `/app/organisation` | Organisation Management | Create organisation, edit org profile (country, currency, address), view verification status |
| `/app/users` | User Management | Invite members by email/role, manage active organisation memberships & roles (`ORGANIZATION_ADMIN`) |
| `/app/audit` | Audit History | Read-only paginated audit trail scoped to active organisation or user |
| `/app/settings` | Account Settings | Profile display name, locale/country preferences, password reset, account deletion workflow |

---

## 3. Administrative Application Routes (`/admin/*`)

Protected by `AdminGuard` (`SUPER_ADMIN` or `PLATFORM_ADMIN` only) and backed by Firestore Security Rules.

| Route | Module | Administrative Actions |
| :--- | :--- | :--- |
| `/admin` | Platform Overview | System-wide metrics (users, orgs, pending verifications, open disputes, documented recoveries) |
| `/admin/users` | User Administration | Search users, inspect status, suspend/reactivate accounts (writes `auditLogs`) |
| `/admin/organisations` | Organisation Verification | Review organisation details, approve/reject `verificationStatus` |
| `/admin/partners` | Recovery Partner Verification | Verify `partners/{id}`, validate NESREA/state permit expiry (`verificationExpiresAt`), restrict hazardous capabilities |
| `/admin/marketplace` | Marketplace Moderation | Review flagged listings, suspend non-compliant listings |
| `/admin/passports` | Passport Review | Audit passport custody chains, upgrade verified evidence to `INDEPENDENTLY_VERIFIED`, resolve `DISPUTED` states |
| `/admin/transactions` | Transaction Oversight | Monitor transactions and resolve disputes |
| `/admin/reports` | Reports | Platform-wide CSV exports (monthly resources, partner activity, transactions, SDG 12 summaries) |
| `/admin/audit` | Audit History | Global read-only paginated `auditLogs` viewer |
| `/admin/config` | Platform Configuration | Manage `categories`, `countryConfigurations`, `platformConfigurations` (feature flags, pilot-free billing switch) |

---

## 4. Universal UI State Standards

Every asynchronous view and mutation across Public, Authenticated, and Admin routes must implement four explicit states:
1. **Loading:** Accessible skeleton loaders or inline progress indicators.
2. **Empty:** Clear explanation of why no items exist and a single relevant next action (never fake placeholder rows).
3. **Success:** Clear feedback toast/banner and immediate cache invalidation via TanStack Query.
4. **Error:** Actionable, user-safe error messaging with retry controls (never raw stack traces or sensitive auth hints).
