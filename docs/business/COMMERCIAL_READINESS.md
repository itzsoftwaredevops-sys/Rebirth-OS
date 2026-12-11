# REBIRTH OS — Commercial Readiness & Venture Operations

**Startup:** Byzantine Nexus NG  
**Product:** REBIRTH OS (*Give Resources Another Life.*)  
**Status:** Pre-Revenue Pilot Readiness *(No fabricated revenue, customer counts, or unvalidated pricing projections)*

---

## 1. Business Model Canvas

| Block | Specification |
| :--- | :--- |
| **Customer Segments** | Individuals/households; SMEs & corporations; universities, NGOs & public institutions; repair technicians & refurbishers; NESREA-licensed recyclers; circular buyers. |
| **Value Propositions** | Traceable Digital Rebirth Passports; deterministic triage (reuse/repair/recycle/specialist); verified chain of custody; capability-matched partner network; audit-ready SDG 12 reporting. |
| **Channels** | Web SPA (`web.app`), QR-resolved public passports, founder-led B2B/institutional outreach, repair cluster onboarding (Ikeja/Yaba), EPR/sustainability networks. |
| **Customer Relationships** | Self-serve free community accounts; guided onboarding for pilot organisations; verified partner compliance reviews; transparent dispute & support ticketing. |
| **Revenue Streams (Configurable — Inactive Until Validated)** | Business & Enterprise subscriptions, marketplace transaction commissions, recovery verification fees, premium impact reporting, institutional licensing. |
| **Key Resources** | REBIRTH OS modular platform, deterministic assessment & matching engines, verified partner network, NESREA/EPR regulatory alignment. |
| **Key Activities** | Partner verification & permit renewal tracking, platform reliability & security governance, B2B/institutional onboarding, evidence-backed impact auditing. |
| **Key Partners** | NESREA/LASEPA-licensed recyclers, vetted repair/refurbishment workshops, universities, tech hubs, EPRON/PRO ecosystem stakeholders. |
| **Cost Structure** | Firebase Spark (`$0/mo` pilot), domain/email/legal compliance, founder engineering & partner-onboarding operations, post-pilot cloud scaling (Blaze) & payment gateway fees. |

---

## 2. Operating Cost & Unit Economics Framework

### 2.1 Pilot Operating Cost Baseline (Firebase Spark Plan)
- **Cloud Hosting, Auth & Firestore:** `$0 / month` within Spark free-tier quotas (enforced by paginated queries, TanStack Query caching, and zero Cloud Functions / paid AI APIs).
- **Primary Pilot Costs:** Field transport for Lagos/Abuja partner discovery, QR label printing (optional), and legal review of Terms/Privacy/MOUs.

### 2.2 Unit Economics Formulas *(To Be Populated Post-Pilot)*
- `CAC` = Total sales/onboarding cost / New active paying organisations.
- `Gross Margin per Verified Asset` = Verification or commission revenue − Direct admin review & cloud cost.
- `LTV / CAC` = `(ARPA × Gross Margin × Avg Retention Months) / CAC`.
- **Activation Rule:** Do not publish live subscription prices or charge commissions until Phase 1 WTP interviews and Phase 9 pilot feedback establish validated price bands.

---

## 3. Partner Onboarding & Customer Support SOPs

1. **Partner Onboarding:** Organisation registration → Partner application (`/app/partners`) → Admin review of CAC/identity & NESREA/state permits (`/admin/partners`) → 1-year `verificationExpiresAt` approval → Periodic audit.
2. **Customer Support & Disputes:** Public/in-app enquiries logged in `supportTickets`; transaction disputes logged in `disputes` and escalated to `/admin/transactions` with append-only `auditLogs`.

---

## 4. Venture Risk Register

| Risk | Severity | Mitigation |
| :--- | :---: | :--- |
| **Hazardous WEEE Misrouting** | Critical | Deterministic hazardous gate (`SPECIALIST_REVIEW_REQUIRED`) + hard partner matching exclusion (`handlesHazardous && VERIFIED`). |
| **Platform Disintermediation (Off-Platform Deals)** | High | Deliver recurring B2B value through Digital Rebirth Passports, audit trails, and verified ESG/SDG impact reports that off-platform deals cannot provide. |
| **Slow Institutional Sales Cycles** | High | Start with 90-day pilot-free deployments at agile SMEs, tech hubs, and university departments to build documented case studies first. |
| **Data Privacy Breach on Retired Devices** | High | Explicit owner data-wiping disclosure, certified-recycler routing, and strict PII redaction on public QR passports. |
| **Firebase Spark Quota Exhaustion** | Medium | Cursor/limit pagination on all collections, zero unbounded realtime listeners, and clear Blaze upgrade trigger only after revenue validation. |

---

## 5. Market Expansion Strategy

1. **Stage 1 (Months 1–6):** Lagos State pilot corridor (Ikeja, Yaba, VI/Lekki) — validate EEE workflows, partner verification, and WTP.
2. **Stage 2 (Months 6–12):** National expansion to FCT Abuja, Port Harcourt, and Ibadan leveraging existing recycler collection centers.
3. **Stage 3 (Year 2+):** West & East Africa (Ghana `GHS`, Kenya `KES`) and international circular markets using built-in `countryConfigurations`, ISO 4217 currency minor units, and configurable regulatory profiles.
