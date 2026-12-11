# REBIRTH OS — Testing Strategy

**Version:** 1.0  
**Tooling:** Vitest, React Testing Library, Firebase Emulator Suite, Playwright (Phase 8)

---

## 1. Test Pyramid

### 1.1 Unit Tests (`tests/unit/` — Vitest)
Covers pure domain logic and validation without external network calls:
- Resource & transaction lifecycle state machines (`lifecycle.test.ts`).
- ISO 4217 minor-unit currency formatting & arithmetic (`currency.test.ts`).
- Digital Rebirth Passport ID format & SHA-256 canonical event hashing (`passport.test.ts`).
- Zod input validation schemas (`validation.test.ts`).
- Deterministic resource assessment rules (`assessment.test.ts`, Phase 6).
- Partner matching score & hazardous safety gating (`matching.test.ts`, Phase 6).
- Impact aggregation & double-counting prevention (`impact.test.ts`, Phase 7).

### 1.2 Component & Integration Tests (`tests/integration/` — Vitest + RTL + Emulator)
- Auth guards, suspended-account blocking, and role-scoped navigation.
- Resource registration, passport generation, custody event append, marketplace listing, and impact reporting flows.
- Firestore Security Rules tests (cross-tenant denial, privilege-escalation denial, unauthenticated read denial, append-only audit/event enforcement). *(Requires Java Runtime for Firebase Firestore Emulator.)*

### 1.3 End-to-End Tests (`tests/e2e/` — Playwright, Phase 8)
- Full user journey: registration → organisation creation → resource registration → assessment → DRP generation → marketplace listing → partner match → custody event → recovery confirmation → impact dashboard.

---

## 2. Release Quality Gates

No release or phase marked complete may bypass:
1. `npm run typecheck` (TypeScript strict mode, zero errors).
2. `npm run test` (all unit and integration tests passing).
3. `npm run build` (clean production Vite bundle).
4. Explicit disclosure of any tests not executed due to environment constraints (e.g., missing JVM for local Firestore Emulator).
