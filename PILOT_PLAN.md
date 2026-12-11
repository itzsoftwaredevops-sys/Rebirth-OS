# REBIRTH OS — 90-Day Pilot Operations Plan

**Version:** 1.0  
**Owner:** Byzantine Nexus NG  
**Pilot Geography:** Lagos State (Primary: Ikeja, Yaba, Victoria Island–Lekki) · FCT Abuja (Secondary)  
**Status:** Ready for Field Execution *(Targets below are explicit pilot goals, not achieved results)*

---

## 1. 90-Day Pilot Objectives (Targets)

| Metric | 90-Day Target | Current Actual | Verification Requirement |
| :--- | :---: | :---: | :--- |
| Assets Registered & Assessed | 100 | 0 | Logged in `resources` + `assessments` (`rulesVersion: 1.0.0`) |
| Participating Organisations | 5 | 0 | Verified `organisations` with signed pilot consent |
| Verified Recovery Partners | 3 | 0 | Approved in `/admin/partners` (incl. >= 1 NESREA-licensed recycler) |
| Documented Recovery Outcomes | 50 | 0 | Completed `impactRecords` + custody events backed by evidence references |
| Genuine Customer Value Validation | >= 1 | 0 | Documented post-pilot interview & willingness-to-pay evaluation |

---

## 2. Target Participant Mix

- **Institutional & Business Supply (5+):** Universities, tech hubs, SMEs, NGOs, or corporate branches holding retired laptops, monitors, printers, or networking equipment.
- **Repair & Refurbishment Partners (2+):** Vetted workshops in Ikeja Computer Village / Yaba agreeing to transparent grading and safe routing of non-repairable hazardous fractions.
- **Licensed E-Waste Recycler (1+):** NESREA/LASEPA-accredited facility with active environmental permits (mandatory before accepting any `HAZARDOUS_DAMAGED` or `SPECIALIST_REVIEW_REQUIRED` assets).
- **Selected Individual Contributors:** Urban households/students testing the free community flow.

---

## 3. Twelve-Step Pilot Operations Runbook

1. **Recruit Participants:** Outreach via founder network, Lagos/Abuja tech hubs, universities, and licensed recyclers (using [PARTNER_ACQUISITION_STRATEGY.md](./docs/research/PARTNER_ACQUISITION_STRATEGY.md)).
2. **Obtain Consent & Participation Agreements:** Collect signed pilot participation terms covering ownership authority, data-wiping responsibility, honest custody attestation, and zero guaranteed recovery value.
3. **Register Eligible Resources:** Onboard assets via `/app/resources/new` with ownership declaration, estimated weight, condition, and consent timestamp.
4. **Conduct Deterministic Assessments:** Run `/app/assessments` on every registered asset; escalate any hazardous flags (`SPECIALIST_REVIEW_REQUIRED`) exclusively to licensed recyclers.
5. **Generate Digital Rebirth Passports:** Issue unique `REB-NG-YYYY-XXXXXX` passports with QR codes via `/app/passports` and attach printed/digital QR labels where practical.
6. **Match Verified Recovery Partners:** Rank eligible verified partners via `/app/partners` using transparent capability, proximity, and safety scoring.
7. **Record Chain-of-Custody Events:** Log `COLLECTED`, `IN_PROCESSING`, and `CUSTODY_TRANSFERRED` events (`ATTESTED` by partners) with handover slip references.
8. **Confirm Recovery Outcomes:** Close completed recoveries (`REUSED`, `REPAIRED`, `REFURBISHED`, `RECYCLED`) and log measured weights in `/app/impact`.
9. **Verify Evidence & Measure Impact:** Platform administrators review supporting evidence in `/admin/passports` before upgrading any record to `INDEPENDENTLY_VERIFIED`.
10. **Collect Customer Feedback:** Conduct structured exit interviews with every participating organisation and partner.
11. **Evaluate Willingness to Pay:** Run Van Westendorp WTP pricing tests with pilot organisations and partners to validate commercial tiers.
12. **Produce Pilot Evaluation Report:** Publish an honest, evidence-backed evaluation comparing actuals vs. targets, operational bottlenecks, and go/no-go criteria for `v1.0.0`.

---

## 4. Pilot Timeline (12 Weeks)

- **Weeks 1–2:** Deploy live Firebase Spark instance (`FIREBASE_DEPLOYMENT.md`), finalize participant MOUs, verify initial 3 recovery partners.
- **Weeks 3–6:** Onboard 5 organisations, register & assess first 50+ EEE assets, issue DRPs, execute initial partner handovers.
- **Weeks 7–10:** Complete custody & recovery outcomes for target 50+ assets, test marketplace enquiries, audit impact records & CSV exports.
- **Weeks 11–12:** Conduct exit interviews, WTP validation, Spark quota review, and publish Pilot Evaluation Report.

---

## 5. Mandatory Safety & Integrity Guardrails

- Never route `HAZARDOUS_DAMAGED` assets to unverified or non-licensed partners.
- Never collect payment card details or imply online payment processing during the pilot.
- Never report `RECORDED` self-submissions as `INDEPENDENTLY_VERIFIED` impact.
