# REBIRTH OS — Phase 3B: Anonymised Stakeholder Interview Register (`MET-03`)

**Status:** **CLOSED (Local Feature, Rules & Tests Verified; `0 / 33` Interviews Recorded — Zero Fabrication)**

## 1. Purpose
Supports the Blueprint Phase 1 target of **33 stakeholder discovery interviews** (individuals/households, SMEs/corporates, universities/institutions, repair technicians, refurbishers, recyclers, regulators/NGOs) without storing personally identifiable information in Firestore.

## 2. Implementation Summary
- **Domain Model (`src/domain/types.ts`):** Added `StakeholderCategory`, `InterviewStatus` (`PLANNED | COMPLETED | CANCELLED`), and `StakeholderInterview`.
- **Service & Anonymisation Guard (`src/services/interviewService.ts`):**
  - `assertAnonymisedInterviewText()` requires explicit `anonymisedConfirmed === true` and scans `referenceId`, `keyFindingsSummary`, and `followUpActions` with `detectPublicPiiIndicators()`, blocking emails, phone numbers, coordinates, street/plot markers, and contact prompts.
  - `createStakeholderInterview()` writes both `stakeholderInterviews/{id}` and an immutable `auditLogs/{id}` entry (`INTERVIEW_RECORDED`) via `writeBatch`.
- **Admin UI & Navigation (`src/features/admin/AdminPages.tsx`, `src/components/layout/AdminShellLayout.tsx`, `src/App.tsx`):**
  - Wired `/admin/interviews` (`AdminInterviewsPage`) displaying the `X / 33 Completed` counter backed by `adminGetCohortMetrics()` and a clean empty state when zero records exist.
- **Firestore Security Rules (`firebase/firestore.rules` L709–717):** Restricts `stakeholderInterviews` reads and writes exclusively to `isPlatformAdmin()` (`isSuperAdmin()` delete), requiring `anonymisedConfirmed == true`, `referenceId.size() >= 3`, and valid `status`.

## 3. Verification
- `tests/unit/interviewRegister.test.ts`: **3/3 passing**.
- `npm run test:rules` Scenario M: Verified ordinary users cannot read/write `stakeholderInterviews`, admins cannot save `anonymisedConfirmed: false`, and compliant anonymised entries succeed.
