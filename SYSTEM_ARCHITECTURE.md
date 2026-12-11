# REBIRTH OS — System Architecture

**Version:** 1.0  
**Pattern:** Modular Monolith (Client-Rendered React/TypeScript SPA + Firebase Spark Backend)  
**Owner:** Byzantine Nexus NG

---

## 1. Architectural Principles

1. **Modular Monolith:** Single deployable SPA with strict internal module boundaries (`domain`, `validation`, `config`, `infrastructure`, `services`, `features`, `components`). No premature microservices.
2. **Firebase Spark Compatibility:** Uses Firebase Authentication, Cloud Firestore, and Firebase Hosting exclusively. Does **not** require Cloud Functions, Cloud Run, paid Cloud Storage buckets, or paid external AI APIs for core operations.
3. **Database-Enforced Security:** All role checks, organisation tenant isolation, suspended-account blocks, and append-only event/audit guarantees are enforced in `firebase/firestore.rules`.
4. **International-Ready Core:** All relevant records carry `countryCode`, ISO 4217 `currencyCode`, integer minor units for money, UTC timestamps, `locale`, `region`, and configurable country/regulatory profiles.

---

## 2. Layered Architecture

```mermaid
flowchart TD
  P["Presentation Layer (Public, /app, /admin)"] --> A["Application / Feature Services"]
  A --> D["Domain Layer (Types, State Machines, DRP Crypto, Assessment, Matching, Currency)"]
  A --> V["Validation Layer (Shared Zod Schemas)"]
  A --> I["Infrastructure Layer (Firebase Auth, Firestore, Emulator Adapter)"]
  I --> F["Firebase Spark (Auth + Cloud Firestore + Hosting)"]
```

### 2.1 Presentation Layer (`src/features/`, `src/components/`)
- **Public Website:** 13 public routes + QR-resolved `/passport/:passportNumber`.
- **Authenticated Portal (`/app/*`):** User dashboard, organisation portal, partner portal, resource & passport workflows, marketplace, impact analytics.
- **Admin Portal (`/admin/*`):** Platform administration (`SUPER_ADMIN` / `PLATFORM_ADMIN` only).

### 2.2 Application Layer (`src/services/`)
- Explicit service modules per bounded context: Identity, Organisations, Resources, Assessments, Passports & Chain of Custody, Marketplace & Transactions, Partners & Matching, Impact Analytics, Notifications, Audit Logging.
- Uses TanStack Query for caching, pagination, and deterministic cache invalidation to minimize Firestore reads.

### 2.3 Domain Layer (`src/domain/`, `src/validation/`, `src/config/`)
- Pure, framework-agnostic TypeScript modules (100% unit-testable without Firebase):
  - `roles.ts`: 10-role RBAC definitions & helpers.
  - `lifecycle.ts`: Resource & marketplace transaction state machines.
  - `passport.ts`: `REB-COUNTRY-YEAR-UNIQUEID` generator & canonical SHA-256 event hashing.
  - `currency.ts`: ISO 4217 minor-unit formatting & conversion.
  - `assessment.ts` *(Phase 6)*: Deterministic explainable assessment rules engine.
  - `matching.ts` *(Phase 6)*: Transparent partner matching scorer.
  - `impact.ts` *(Phase 7)*: Evidence-tiered impact aggregation.

### 2.4 Infrastructure Layer (`src/infrastructure/`)
- Firebase Web SDK v11 modular client (`auth`, `firestore`), configured via typed `VITE_FIREBASE_*` environment variables.
- Automatic Firebase Emulator Suite connection when `VITE_USE_FIREBASE_EMULATORS=true`.
- Web Crypto API (`crypto.subtle.digest('SHA-256', ...)`) for client-side tamper-evident custody chaining.

---

## 3. Repository Layout

```text
rebirth-os/
├── firebase/
│   ├── firestore.rules
│   └── firestore.indexes.json
├── src/
│   ├── config/          # Env parser, countries, categories
│   ├── domain/          # Pure types, state machines, currency, DRP crypto
│   ├── validation/      # Centralised Zod schemas
│   ├── infrastructure/  # Firebase client & emulator adapters
│   ├── services/        # Firestore/Auth application services
│   ├── components/      # Reusable UI primitives & layouts
│   ├── features/        # Feature pages (public, auth, app, admin)
│   └── lib/             # Shared utilities (cn, csv)
├── tests/
│   ├── unit/            # Vitest pure domain & validation tests
│   ├── integration/     # Auth, Firestore rules & workflow tests
│   └── e2e/             # Playwright end-to-end tests
└── docs/
    ├── research/
    └── product/
```
