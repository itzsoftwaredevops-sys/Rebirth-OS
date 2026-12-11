# REBIRTH OS — Business Model & Commercial Architecture

**Version:** 1.0  
**Startup:** Byzantine Nexus NG  
**Classification:** For-profit, technology-enabled social enterprise  
**Primary Market:** Nigeria | **Expansion:** International  
**Primary SDG:** SDG 12 — Responsible Consumption and Production (Supporting: SDGs 9, 11, 13)

---

## 1. Core Value Proposition

REBIRTH OS transforms discarded and underutilized Electrical and Electronic Equipment (EEE) into traceable economic opportunities—without requiring Byzantine Nexus NG to own or operate physical recycling plants. The platform coordinates asset owners with verified repairers, refurbishers, licensed recyclers, and circular buyers.

---

## 2. Target Customer Segments

| Segment | Role on Platform | Primary Value Delivered |
| :--- | :--- | :--- |
| **Individuals & Households** | `INDIVIDUAL_USER`, `BUYER` | Simple device assessment, trusted repair/resale/drop-off options, transparent pricing & provenance |
| **SMEs & Corporations** | `BUSINESS_OWNER`, `ORGANIZATION_ADMIN` | Structured IT asset retirement, residual value recovery, auditable custody trails, affordable refurbished supply |
| **Universities, NGOs & Government** | `ORGANIZATION_ADMIN`, `AUDITOR` | Compliant institutional disposal workflows, Digital Rebirth Passports, evidence-backed SDG/ESG reporting |
| **Repair Technicians & Refurbishers** | `REPAIR_TECHNICIAN`, `REFURBISHER` | Pre-assessed institutional & consumer supply leads, verified reputation, graded marketplace channel |
| **Recycling & Material Recovery Organisations** | `RECOVERY_PARTNER` | Qualified, pre-classified WEEE & hazardous-stream routing, digitized custody attestation, EPR alignment |

---

## 3. Configurable Revenue Architecture

REBIRTH OS implements a configurable `platformConfigurations` and `subscriptionRecords` model supporting seven revenue streams—**none of which are activated for live billing until pricing and service terms are validated through Phase 1 WTP research and Phase 9 pilot feedback**:

1. **Free Community Accounts:** Individual/household registration, basic resource assessment, public passport viewing, and marketplace browsing at zero subscription cost.
2. **Paid Business Subscriptions:** Monthly/annual SME tier for multi-user organisation workspaces, bulk resource registration, and inventory tracking.
3. **Enterprise Subscriptions:** Multi-site institutional/corporate plans with auditor seats, custom regulatory profiles, and advanced custody workflows.
4. **Marketplace Transaction Commissions:** Transparent percentage or flat fee disclosed upfront before buyers and sellers agree to a transaction.
5. **Recovery Verification Services:** Per-asset or per-batch fee for formal evidence review and independent verification workflows.
6. **Premium Impact Reporting:** Exportable institutional SDG 12, waste-diversion, and audit-ready impact reports.
7. **Institutional Licensing:** Dedicated deployment or programmatic licensing for universities, PROs, municipalities, or corporate sustainability initiatives.

### Currency & Financial Design Rules
- All monetary fields use **ISO 4217 currency codes** (e.g., `NGN`, `USD`, `GBP`, `EUR`) and **integer minor units** (e.g., kobo/cents) via `askingPriceMinor`, `agreedAmountMinor`, `economicValueMinor`.
- Never hardcode Nigerian Naira into domain logic.

---

## 4. Non-Negotiable Commercial & Operating Principles

1. **Asset-Light Coordination:** No owned recycling plants or collection fleets required for initial operations; coordinate existing verified service providers.
2. **Mandatory Partner Verification:** Recovery partners—especially licensed recyclers handling hazardous WEEE—must pass platform admin verification with tracked permit expiry.
3. **Fee Transparency:** Users must clearly see any applicable marketplace fees before committing to a transaction.
4. **No Unsubstantiated Guarantees:** Never promise guaranteed recovery value, guaranteed buyer availability, or unsupported sustainability certifications.
5. **Evidence-Backed Environmental Claims:** Only completed, documented recovery outcomes count toward diverted waste or environmental impact.
6. **Pilot Payment Boundary:** During the initial Firebase Spark pilot, track enquiries, offers, and agreed transactions without collecting/storing payment card details or falsely indicating online payment settlement.

---

## 5. Commercial Activation Gate

Before switching any paid tier or commission from `PILOT_FREE` to `ACTIVE`:
1. Complete Phase 1 willingness-to-pay (WTP) validation (`PV-05` in `docs/research/PROBLEM_VALIDATION_REPORT.md`).
2. Complete 90-day pilot validation (target: 5 organisations, 3 verified partners, 100 assets assessed, 50 documented outcomes).
3. Finalize legal Terms of Service, fee schedules, and compliant server-side payment gateway integration (post-Spark upgrade).
