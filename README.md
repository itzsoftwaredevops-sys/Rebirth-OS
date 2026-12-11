# REBIRTH OS

**Give Resources Another Life.**

Built by **Byzantine Nexus NG** — a circular-economy technology platform designed to identify, assess, recover, redistribute, and track underutilized resources, starting with Electrical and Electronic Equipment (EEE) in Nigeria with an international-ready architecture.

- **Primary SDG:** SDG 12 — Responsible Consumption and Production
- **Supporting SDGs:** SDG 9, SDG 11, and SDG 13
- **Target Hosting:** Firebase Spark Plan (`web.app`)
- **Current Stage:** Phase 8 — Security, QA, Admin Console & Deployment Readiness Complete (v0.9.0-rc; live Firebase Spark deployment & Phase 1 primary interviews pending operator execution)

---

## Core Capabilities (Target v1.0)

1. **Digital Rebirth Passport (DRP):** Unique traceable lifecycle records (`REB-COUNTRY-YEAR-UNIQUEID`) with QR resolution and tamper-evident event chaining.
2. **AI-Assisted Resource Assessment:** Explainable, deterministic rules-based assessment recommending reuse, repair, refurbishment, recycling, or specialist review.
3. **Verified Recovery Chain of Custody:** Append-only custody logs distinguishing *Recorded*, *Attested*, and *Independently Verified* events.
4. **Circular Resource Marketplace:** Listings, partner matching, enquiry/offer tracking, and transaction lifecycle management.

---

## Repository Structure

```text
rebirth-os/
├── docs/
│   ├── research/          # Phase 1 research, discovery & validation deliverables
│   └── product/           # Phase 2 RBAC, routes, resource & passport specs
├── PRODUCT_REQUIREMENTS.md
├── BUSINESS_MODEL.md
├── RESEARCH_METHODOLOGY.md
├── CONTRIBUTING.md
├── CHANGELOG.md
└── README.md
```

*(Application code, Firebase rules/indexes, and test suites will be introduced sequentially starting in Phase 3.)*

---

## Phase 1 Deliverables

| Deliverable | Location | Status |
| :--- | :--- | :--- |
| Research Methodology & Interview Guides | [RESEARCH_METHODOLOGY.md](./RESEARCH_METHODOLOGY.md) | Complete (Protocol Ready) |
| Market Research Report | [docs/research/MARKET_RESEARCH_REPORT.md](./docs/research/MARKET_RESEARCH_REPORT.md) | Secondary Complete; Primary Pending |
| Competitor Matrix | [docs/research/COMPETITOR_MATRIX.md](./docs/research/COMPETITOR_MATRIX.md) | Secondary Complete |
| Customer Personas | [docs/research/CUSTOMER_PERSONAS.md](./docs/research/CUSTOMER_PERSONAS.md) | Provisional (Pending Field Validation) |
| Problem Validation Report | [docs/research/PROBLEM_VALIDATION_REPORT.md](./docs/research/PROBLEM_VALIDATION_REPORT.md) | Pending 33 Field Interviews |
| Customer Journey Maps | [docs/research/CUSTOMER_JOURNEY_MAPS.md](./docs/research/CUSTOMER_JOURNEY_MAPS.md) | Baseline Mapped (Pending Validation) |
| Regulatory Considerations Report | [docs/research/REGULATORY_CONSIDERATIONS_REPORT.md](./docs/research/REGULATORY_CONSIDERATIONS_REPORT.md) | Complete (NESREA / EPR / NDPA) |
| Partner Acquisition Strategy | [docs/research/PARTNER_ACQUISITION_STRATEGY.md](./docs/research/PARTNER_ACQUISITION_STRATEGY.md) | Ready for Pilot Outreach |
| Market Assumptions Register | [docs/research/MARKET_ASSUMPTIONS_REGISTER.md](./docs/research/MARKET_ASSUMPTIONS_REGISTER.md) | Active Register |

## Phase 2 Deliverables

| Deliverable | Location | Status |
| :--- | :--- | :--- |
| Product Requirements Document (PRD) | [PRODUCT_REQUIREMENTS.md](./PRODUCT_REQUIREMENTS.md) | Complete |
| Business Model & Commercial Architecture | [BUSINESS_MODEL.md](./BUSINESS_MODEL.md) | Complete |
| RBAC Permission Matrix (10 Roles) | [docs/product/RBAC_PERMISSION_MATRIX.md](./docs/product/RBAC_PERMISSION_MATRIX.md) | Complete |
| Route Map & Workflow Specification | [docs/product/ROUTE_AND_WORKFLOW_SPEC.md](./docs/product/ROUTE_AND_WORKFLOW_SPEC.md) | Complete |
| Resource, Assessment & DRP Specification | [docs/product/RESOURCE_AND_PASSPORT_SPEC.md](./docs/product/RESOURCE_AND_PASSPORT_SPEC.md) | Complete |

## Phase 3 Deliverables

| Deliverable | Location | Status |
| :--- | :--- | :--- |
| System Architecture | [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | Complete |
| Cloud Firestore Database Schema | [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | Complete |
| Security Model & Firestore Rules | [SECURITY_MODEL.md](./SECURITY_MODEL.md), [firebase/firestore.rules](./firebase/firestore.rules) | Complete |
| Testing Strategy & Unit Tests | [TESTING_STRATEGY.md](./TESTING_STRATEGY.md), `tests/unit/` | Complete |
| Firebase Spark Deployment Guide | [FIREBASE_DEPLOYMENT.md](./FIREBASE_DEPLOYMENT.md), [firebase.json](./firebase.json) | Complete |
| Modular Monolith Core (`domain`, `validation`, `config`, `infrastructure`) | `src/` | Complete |

---

## Evidence & Integrity Policy

REBIRTH OS strictly prohibits fabricating customer counts, interview results, pilot outcomes, verified recycling weights, environmental savings, partner agreements, revenue, regulatory approvals, or AI accuracy figures. All provisional hypotheses and pending primary validation items are explicitly labeled.
