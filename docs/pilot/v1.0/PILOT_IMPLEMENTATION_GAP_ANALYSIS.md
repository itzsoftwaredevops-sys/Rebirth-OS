# REBIRTH OS — Pilot Operations v1.0: Implementation Gap Analysis

**Inspected Baseline:** `0ca48f7` → Phase 2 Remediation Complete (`2026-12-12T08:55:58Z`)  
**Priority Legend:**
- **P0:** Blocks safe pilot operation.
- **P1:** Required before or during the first pilot cohort.
- **P2:** Valuable operational or UX improvement.
- **P3:** Post-pilot / paid-tier architectural enhancement.

---

## 1. Gaps Resolved Locally (Phase 1 & Phase 2 — Pending Operator Deploy Approval)

| Gap ID | Priority | Summary of Remediation | Verification Evidence | Prod Deployment Impact |
| :-: | :-: | :--- | :--- | :--- |
| **Phase 1 Guardrails** | **P0/P1** | Blocked `HAZARDOUS_DAMAGED` marketplace listings in schema/service/UI (`schemas.ts`, `marketplaceService.ts`, `MarketplacePage.tsx`); excluded expired partners in `listVerifiedPartners()`; added partner **Suspend** control. | `validation.test.ts` (`7/7`), `matching.test.ts` (`3/3`), `tsc -b` build pass | Hosting deploy |
| **G-01** | **P1** | **Impact Record Verification Workflow:** Added `reviewStatus`, `reviewHistory`, `adminListImpactRecords()`, `adminReviewImpactRecord()`, `AdminImpactReviewPage` (`/admin/impact`), `REJECTED` exclusion in `aggregateImpactRecords()`, and Firestore Rules blocking self-approval & non-admin `verifiedWeightGrams` writes. | `impact.test.ts` (`4/4`), Emulator Scenario `L` (`18/18` suite), `AdminPages.tsx` | **Requires `firestore:rules` + `hosting` deploy** |
| **G-02** | **P1** | **Atomic Passport Operations:** Refactored `issuePassportForResource()` to atomic 5-doc `writeBatch()`, `appendCustodyEvent()` & `togglePassportVisibility()` to optimistic-concurrency `runTransaction()` with `PassportConflictError` + lifecycle validation, and updated `firebase/firestore.rules` to `getAfter()`/`existsAfter()`. | `passportAtomic.test.ts` (`6/6`), Emulator Scenario `K` (`18/18` suite) | **Requires `firestore:rules` + `hosting` deploy** |
| **G-03 (Ops)** | **P1** | **Data Governance Operations (NDPA 2023 Ops Prep):** Created [DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md](../../operations/DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md) covering pre-disclosure identity verification, Spark manual 30-day DSAR/erasure SLA, retention, and 72h breach evaluation—distinct from pending external legal counsel review. | Cross-linked in `ADMINISTRATOR_RUNBOOK.md` & `DATA_GOVERNANCE_AND_PRIVACY.md` | None (docs) |
| **G-05** | **P1** | **Support Tickets & Dispute Controls:** Added `AdminSupportDisputesPage` (`/admin/support`), `adminUpdateSupportTicket()`, `adminResolveDispute()`, `listUserSupportTickets()` (stripping `internalNotes`), `My Support Tickets` view on `NotificationsPage`, and tightened `supportTickets` `allow update: if isPlatformAdmin()`. | Emulator Scenario `M` (`18/18` suite), `typecheck`, `build` | **Requires `firestore:rules` + `hosting` deploy** |
| **G-06** | **P2 → P1** | **Seven-State Partner Verification Lifecycle:** Implemented `DRAFT → SUBMITTED → UNDER_REVIEW → VERIFIED / REJECTED`, `SUSPENDED`, `EXPIRED` with `PARTNER_VERIFICATION_TRANSITIONS`, `canTransitionPartnerStatus()`, mandatory rejection/suspension rationales, decision history, draft/resubmit UI (`PartnersPage`), and self-approval block in `firestore.rules`. | `lifecycle.test.ts` (`7/7`), `matching.test.ts` (`3/3`), Emulator Scenario `M` | **Requires `firestore:rules` + `hosting` deploy** |

---

## 2. Remaining Open Gaps (Post-Phase 2)

| ID | Priority | Gap Description | Remaining Impact & Required Action | Target Phase / Owner |
| :-: | :-: | :--- | :--- | :--- |
| **G-03 (Legal)** | **P0 (Field Gate)** | **External Nigerian Legal Counsel Review (NDPA 2023)** | Documented controls exist in `DSAR_AND_DATA_GOVERNANCE_RUNBOOK.md`, but statutory NDPA legal compliance cannot be claimed until external Nigerian counsel reviews consent notices and Google Cloud cross-border transfers. | Legal Counsel / Founder (Pre-intake) |
| **G-04** | **P1** | **App Check Post-Deploy Enforcement Rollout** | Fraud Defense is `TOKEN VERIFIED` in monitoring mode on live `cb89110`. Operator must verify `> 95%` verified requests over 48–72h before enabling **Enforce** on Cloud Firestore. | Operator (Firebase Console) |
| **G-07** | **P2** | **Multi-Evidence Attachment UI on `RegisterResourcePage` & Passport Linking in `ImpactAnalyticsPage`** | Registration UI currently captures 1 text reference despite schema `.max(10)`. Does not block controlled pilot when SOP reference naming is followed. | Phase 3 (UX polish) |
| **G-08** | **P2** | **Live `/admin/config` UI & CI `test:rules` Job** | `/admin/config` remains a static placeholder (`AdminModulePage`); `.github/workflows/ci.yml` does not yet run `npm run test:rules` on GitHub runners. | Phase 3 (CI/Admin polish) |
| **G-09** | **P3** | **Server-Side Cryptographic Custody Signatures, Persistent File Storage & Payment Gateway** | Deferred intentionally to preserve Firebase Spark zero-billing (`$0/mo`) and zero-backend constraints. Requires Blaze architecture decision. | Post-Pilot (Blaze) |
