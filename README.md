# REBIRTH OS

**Give Resources Another Life.**

Built by **Byzantine Nexus NG** — a circular-economy operating platform designed to identify, assess, recover, redistribute, and track underutilized Electrical and Electronic Equipment (EEE) in Nigeria with an international-ready architecture.

- **Primary SDG:** SDG 12 — Responsible Consumption and Production
- **Supporting SDGs:** SDG 9, SDG 11, and SDG 13
- **Target Hosting:** Firebase Spark Plan (`web.app`)
- **Release Stage:** `v0.9.2` — Conditionally Ready for Controlled Pilot *(Operational runbooks, Dutse/Jigawa pilot governance, and `@grpc/grpc-js` dependency remediation complete; Java 21+ `test:rules` run, App Check Console enrollment, and `[E2E TEST]` listing moderation pending operator closure)*

---

[Project overview · REBIRTH OS and resource reuse](https://abdulganiyyu-dev.web.app/projects/rebirth-os)

## Core Capabilities

1. **Digital Rebirth Passport (DRP):** Globally unique lifecycle IDs (`REB-COUNTRY-YEAR-UNIQUEID`), QR code generation, PII-redacted public passport resolution (`/passport/:passportNumber`), and tamper-evident SHA-256 event chaining.
2. **Explainable Resource Assessment:** Deterministic rules engine (`v1.0.0`) routing EEE to reuse, repair, refurbishment, recycling, or mandatory `SPECIALIST_REVIEW_REQUIRED` for hazardous items (zero paid AI API dependency).
3. **Verified Recovery Chain of Custody:** Append-only custody logs strictly distinguishing *Self-Recorded (Unverified)*, *Partner Attested*, and *Independently Verified* events.
4. **Circular Resource Marketplace & Matching:** ISO 4217 minor-unit listings, transparent capability/proximity partner matching with hazardous safety gating, structured enquiry/transaction tracking, and dispute reporting.
5. **Enterprise & Impact Intelligence:** Multi-tenant organisation workspaces, 10-role RBAC enforced in Firestore Security Rules, deduplicated SDG 12 impact analytics, Recharts visualizations, and formula-safe CSV exports.

---

## Quick Start (Local Development)

```bash
npm install
cp .env.example .env.local
npm run typecheck
npm run test
npm run build
npm run dev
```

*(For local Firebase Emulator persistence, install Java 11+ and run `firebase emulators:start`. See [FIREBASE_DEPLOYMENT.md](./FIREBASE_DEPLOYMENT.md).)*

---

## Complete Project Documentation Index

| Document | Purpose |
| :--- | :--- |
| [PRODUCT_REQUIREMENTS.md](./PRODUCT_REQUIREMENTS.md) | Master PRD (10 roles, 13 public, 15 authenticated, 10 admin modules, NFRs) |
| [BUSINESS_MODEL.md](./BUSINESS_MODEL.md) | Target customers, configurable 7-stream revenue model, commercial activation gate |
| [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | Modular monolith layers, Spark-plan guardrails, international architecture |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | Cloud Firestore collections, subcollections, and composite indexes |
| [SECURITY_MODEL.md](./SECURITY_MODEL.md) | RBAC, tenant isolation, privilege-escalation prevention, append-only audit rules |
| [FIREBASE_DEPLOYMENT.md](./FIREBASE_DEPLOYMENT.md) | Firebase Spark deployment sequence and emulator setup |
| [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) | Unit, component, Firestore Rules, and E2E testing strategy |
| [RESEARCH_METHODOLOGY.md](./RESEARCH_METHODOLOGY.md) | Phase 1 mixed-method protocol, 33-interview sampling plan, WTP guides |
| [PILOT_PLAN.md](./PILOT_PLAN.md) | 90-day Lagos/Abuja pilot runbook, targets, and evaluation criteria |
| [IMPACT_METHODOLOGY.md](./IMPACT_METHODOLOGY.md) | Evidence-tiered weight separation & double-counting prevention (`v1.0.0`) |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Engineering standards, commit conventions, quality gates |
| [CHANGELOG.md](./CHANGELOG.md) | Semantic version history across all 9 phases |
| `docs/research/*` | 8 Phase 1 market, competitor, persona, regulatory, partner & assumptions reports |
| `docs/product/*` | RBAC permission matrix, route/workflow spec, resource & DRP spec |
| `docs/business/*` | [COMMERCIAL_READINESS.md](./docs/business/COMMERCIAL_READINESS.md) & [HULT_PRIZE_PACKAGE.md](./docs/business/HULT_PRIZE_PACKAGE.md) |

---

## Evidence & Integrity Policy

REBIRTH OS strictly prohibits fabricating customer counts, interview results, pilot outcomes, verified recycling weights, environmental savings, partner agreements, revenue, regulatory approvals, or AI accuracy figures.
