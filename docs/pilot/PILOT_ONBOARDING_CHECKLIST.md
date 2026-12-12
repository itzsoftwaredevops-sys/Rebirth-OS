# REBIRTH OS — Pilot Organisation & Recovery Partner Checklists

**Project:** REBIRTH OS (Byzantine Nexus NG)  
**Pilot Scope:** Dutse / Jigawa State, Nigeria (EEE Vertical)

---

## 1. Organisation Verification Checklist (`/admin/organisations`)

Before clicking **Approve** (`VERIFIED`) for a pilot university, SME, or institution:

- [ ] **Entity Identity Confirmed:** `legalName` and physical `address` in Dutse / Jigawa (or designated pilot region) verified against official website, institutional letter, or CAC registration.
- [ ] **Authorised Contact Confirmed:** Registering user (`createdByUid`) has verified their email (`emailVerified`) and holds operational authority for asset disposal/retirement.
- [ ] **Pilot Consent Signed:** Written/digital Pilot Participation Agreement obtained acknowledging:
  - Asset ownership/control declaration requirement.
  - Data sanitization responsibility prior to device handover.
  - No guaranteed recovery value or buyer availability.
- [ ] **Workspace Isolation Check:** Organisation members assigned appropriate scoped roles (`ORGANIZATION_ADMIN`, `BUSINESS_OWNER`, `AUDITOR`).

---

## 2. Recovery Partner Authorisation Checklist (`/admin/partners`)

Before clicking **Verify (1 yr)** (`VERIFIED`) for a repair technician, refurbisher, or recycler:

- [ ] **Partner Category Verified:** `partnerType` accurately reflects actual operations (`REPAIR_TECHNICIAN`, `REFURBISHER`, or `RECOVERY_PARTNER`).
- [ ] **Workshop / Facility Verification:** Physical workshop or facility address and service regions (`Jigawa`, etc.) verified.
- [ ] **Technical Capability Screening:** Confirmed EEE categories (`computers-laptops`, `monitors`, `printers`, `mobile-devices`, `networking`, `office-electronics`) match real diagnostic/repair/recycling capability.
- [ ] **Mandatory Hazardous WEEE Gate:**
  - If `handlesHazardous == false`: Confirm partner agrees **never** to accept `HAZARDOUS_DAMAGED` or `SPECIALIST_REVIEW_REQUIRED` items (swollen lithium-ion batteries, CRTs, mercury lamps, leaking PCBs).
  - If `handlesHazardous == true`: Verify active, unexpired **NESREA** and applicable state environmental permits (`permitReference` logged and physical/PDF permit inspected) before approving.
- [ ] **Custody Attestation Pledge:** Partner agrees to log honest `ATTESTED` custody events only upon actual physical receipt/processing and never fabricate weights or recovery outcomes.
- [ ] **Expiry Tracked:** Confirm 1-year `verificationExpiresAt` is set upon approval.
