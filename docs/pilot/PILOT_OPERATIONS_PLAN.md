# REBIRTH OS — Controlled Pilot Operations Plan (Dutse / Jigawa Focus)

**Startup:** Byzantine Nexus NG  
**Product:** REBIRTH OS (`https://rebirth-os.web.app`)  
**Initial Vertical:** Electrical and Electronic Equipment (EEE) — computers, laptops, monitors, printers, mobile devices, networking equipment, and office electronics  
**Potential Initial Pilot Geography:** Dutse / Jigawa State, Nigeria *(with national coordination where licensed hazardous recyclers are located)*  
**Status:** Preparation Ready *(Zero participating organisations or pilot outcomes claimed as existing traction)*

---

## 1. Target Pilot Ecosystem Categories

1. **Universities & Educational Institutions** (e.g., campus ICT directorates, computer laboratories, administrative offices holding retired desktops, laptops, printers, and UPS units).
2. **SMEs & Corporate Asset Managers** (offices, financial branches, tech hubs replacing IT hardware).
3. **Repairers & Refurbishers** (local Dutse/regional electronics technicians and refurbishment workshops).
4. **Authorised Recyclers & Recovery Operators** (NESREA/state-permitted WEEE recyclers for unrecoverable electronics and hazardous batteries/CRTs).

---

## 2. Ten-Area Controlled Pilot Operating Procedures

### 2.1 Pilot Organisation Onboarding Process
1. Founder/operations lead conducts introductory briefing and shares Terms of Service, Privacy Policy, and Pilot Participation Agreement.
2. Organisation representative registers an account (`/auth/register`), verifies email, and creates their organisation workspace (`/app/organisation`) with `countryCode: NG` and `currencyCode: NGN`.
3. Platform Admin verifies organisation eligibility via `/admin/organisations` (`VERIFIED`).

### 2.2 Organisation Verification & 2.3 Recovery Partner Authorisation
- Executed strictly per [PILOT_ONBOARDING_CHECKLIST.md](./PILOT_ONBOARDING_CHECKLIST.md).
- Hazardous WEEE (`HAZARDOUS_DAMAGED` / `SPECIALIST_REVIEW_REQUIRED`) is routed **exclusively** to `RECOVERY_PARTNER` organisations with verified active NESREA/state environmental permits (`handlesHazardous: true`).

### 2.4 Resource Registration Procedure
1. Organisation IT/facilities custodian logs each eligible asset at `/app/resources/new` (category, condition, manufacturer/model, quantity, estimated weight, location `Dutse, Jigawa, NG`, ownership declaration, data-wiping acknowledgment, consent timestamp).
2. Owner wipes personal/institutional storage media prior to physical handover (or selects a verified partner offering certified data destruction).

### 2.5 Digital Rebirth Passport Demonstration & 2.6 Custody-Event Verification Workflow
1. Issue DRP (`REB-NG-YYYY-XXXXXX`) from `/app/resources/:id` and generate/download QR code (`/app/passports/:id`).
2. **Strict Verification Distinction:**
   - `RECORDED` (*Self-Recorded / Unverified*): Initial submission or owner-logged custody update.
   - `ATTESTED` (*Partner Attested*): Confirmed by a verified `RECOVERY_PARTNER`, `REPAIR_TECHNICIAN`, or `REFURBISHER` upon physical intake/processing.
   - `INDEPENDENTLY_VERIFIED`: Upgraded **only** by `PLATFORM_ADMIN` / `SUPER_ADMIN` in `/admin/passports` after reviewing supporting documentary evidence (weighbridge slip, handover receipt, or recovery certificate).
   - **Never present a `RECORDED` event as `INDEPENDENTLY_VERIFIED`.**
3. Demonstrate PII-redacted public QR view (`/passport/:passportNumber`) showing lifecycle status and SHA-256 chain without exposing emails, UIDs, or private notes.

### 2.7 Marketplace Demonstration
- Demonstrate publishing a graded refurbishable listing (`/app/marketplace`), buyer enquiry tracking (`/app/transactions`: `IN_NEGOTIATION → AGREED → COMPLETED`), and Pilot Mode zero-card-collection guardrails.

### 2.8 Impact Measurement Methodology
- Governed by `IMPACT_METHODOLOGY.md` (`v1.0.0`): only completed, documented recovery outcomes logged in `/app/impact` count toward recovery totals; weights are strictly separated into Estimated, Measured, and Independently Verified kilograms; assets are deduplicated by `resourceId`.

### 2.9 Pilot Support Process
- Participants submit issues via `/contact` (`supportTickets`) or designated pilot coordinator contact; transaction/custody disputes are logged via `Mark DISPUTED` in `/app/transactions` and handled per `docs/operations/INCIDENT_RESPONSE.md`.

### 2.10 Participant Feedback Process
- Collect structured feedback at Day 30 and Day 90 covering registration friction, assessment usefulness, DRP/QR value, partner turnaround, and Van Westendorp willingness-to-pay (WTP) prior to enabling any paid subscription tier.
