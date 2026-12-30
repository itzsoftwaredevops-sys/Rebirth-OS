# REBIRTH OS — Phase 3B.7: Git Baseline, Working-Tree & Report Integrity Audit

**Audit Date (UTC):** `2026-12-12T15:00Z`  
**Audit Scope:** Independent baseline, working-tree, and documentation accuracy check (AUDIT-ONLY; zero code/rules/report mutations)

---

## 1. Authoritative Git & Production Baseline Verification

| Property | Verified Observed Value | Source Command / Evidence |
| :--- | :--- | :--- |
| Repository Path | `<repo-root>` | Workspace inspection |
| Current Branch | `main` | `git branch --show-current` -> `main` |
| Current Local `HEAD` | `138c5c5747fe3b35d01a30861aba945d3dd9d3a3` (`138c5c5`) | `git rev-parse HEAD` |
| Live Production Commit | `2feb021b41c02c3e832112eb8378da95ab65c7e8` (`2feb021 feat(admin,ops): add legacy support-notes audit/migration tool and deploy preflight script`) | `git rev-parse 2feb021`; `git log -1 --oneline 2feb021` |
| Live Production URL | `https://rebirth-os.web.app` (Spark `$0/month`) | Baseline context; untouched during audit |
| `.env.local` & Secrets | Gitignored, untracked, untouched; no secrets present in tracked diff | `git status --short` |

---

## 2. Complete Working-Tree Inventory (Before Phase 3B.7)

`git diff --stat` reported **`26` modified tracked files (`+3013 / -265` lines)** plus **`9` untracked paths**:

### Tracked Modified Files (`26`)
- Pilot docs (`4`): [`DATA_GOVERNANCE_AND_PRIVACY.md`](../DATA_GOVERNANCE_AND_PRIVACY.md), [`IMPACT_MEASUREMENT_FRAMEWORK.md`](../IMPACT_MEASUREMENT_FRAMEWORK.md), [`PARTNER_ONBOARDING_FRAMEWORK.md`](../PARTNER_ONBOARDING_FRAMEWORK.md), [`PILOT_CHARTER.md`](../PILOT_CHARTER.md)
- Rules & test config (`2`): [`firebase/firestore.rules`](../../../../firebase/firestore.rules), [`vitest.rules.config.ts`](../../../../vitest.rules.config.ts)
- Application source (`16`): [`src/App.tsx`](../../../../src/App.tsx), [`AdminShellLayout.tsx`](../../../../src/components/layout/AdminShellLayout.tsx), [`src/domain/impact.ts`](../../../../src/domain/impact.ts), [`src/domain/types.ts`](../../../../src/domain/types.ts), [`AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx), [`AuthPages.tsx`](../../../../src/features/auth/AuthPages.tsx), [`RouteGuards.tsx`](../../../../src/features/auth/RouteGuards.tsx), [`ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx), [`PassportDetailPage.tsx`](../../../../src/features/passports/PassportDetailPage.tsx), [`PublicPages.tsx`](../../../../src/features/public/PublicPages.tsx), [`ResourceDetailPage.tsx`](../../../../src/features/resources/ResourceDetailPage.tsx), [`adminService.ts`](../../../../src/services/adminService.ts), [`authService.ts`](../../../../src/services/authService.ts), [`impactService.ts`](../../../../src/services/impactService.ts), [`passportService.ts`](../../../../src/services/passportService.ts), [`src/validation/schemas.ts`](../../../../src/validation/schemas.ts)
- Tests (`4`): [`firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts), [`authService.test.ts`](../../../../tests/unit/authService.test.ts), [`impact.test.ts`](../../../../tests/unit/impact.test.ts), [`passportAtomic.test.ts`](../../../../tests/unit/passportAtomic.test.ts)

### Untracked Paths (`9`)
- `docs/pilot/v1.0/phase-3/` *(contains Phase 3A, 3B, 3B.5, 3B.6 reports, `legal-drafts/`, `rollout/firestore.rules.stageA-expand`, and Phase 3B.7 reports)*
- [`src/config/policies.ts`](../../../../src/config/policies.ts)
- [`src/domain/passportLockMigration.ts`](../../../../src/domain/passportLockMigration.ts)
- [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts)
- [`src/services/interviewService.ts`](../../../../src/services/interviewService.ts)
- [`tests/security/expandContractCompatibility.test.ts`](../../../../tests/security/expandContractCompatibility.test.ts)
- [`tests/unit/cohortMetrics.test.ts`](../../../../tests/unit/cohortMetrics.test.ts)
- [`tests/unit/interviewRegister.test.ts`](../../../../tests/unit/interviewRegister.test.ts)
- [`tests/unit/publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts)

---

## 3. Verification Discrepancies Found in Phase 3B.6 Reports

Adversarial comparison between Phase 3B.6 markdown claims and actual source files identified **four factual misstatements** in Phase 3B.6 documentation:

| Discrepancy | Phase 3B.6 Report Claim | Actual Code Reality Verified |
| :--- | :--- | :--- |
| **`resourcePassportLocks` Delete Rule** | [`PHASE_3B6_C4_PASSPORT_UNIQUENESS_REMEDIATION.md`](PHASE_3B6_C4_PASSPORT_UNIQUENESS_REMEDIATION.md) L28 states: *"`resourcePassportLocks` updates and deletes are strictly disallowed (`allow update, delete: if false`)"*. | [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L330-L331) actually permits `allow update: if false; allow delete: if isSuperAdmin();`. |
| **Partner `null` Expiry Handling** | [`PHASE_3B6_IMPACT_REPORTING_REMEDIATION.md`](PHASE_3B6_IMPACT_REPORTING_REMEDIATION.md) L27 states: *"Active Verified Partners (`verificationExpiresAt` future or null)"*. | [`src/services/adminService.ts`](../../../../src/services/adminService.ts#L782-L787) actually checks `typeof expiresAt === 'string' && expiresAt > nowIso` — treating `null` / missing `verificationExpiresAt` fail-closed as `expired += 1`. |
| **Public `@` Rejection Claim** | [`PHASE_3B6_FIRESTORE_RULES_HARDENING.md`](PHASE_3B6_FIRESTORE_RULES_HARDENING.md) L18 & [`PHASE_3B6_PUBLIC_PRIVACY_REMEDIATION.md`](PHASE_3B6_PUBLIC_PRIVACY_REMEDIATION.md) L31 claim Rules reject `'@'`. | [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L480) uses `!request.resource.data.location.matches('.*@.*\\..*')` — which **allows** `@handle` without a dot and **allows** multiline `\n` strings containing emails (`ADV-6` reproduced). |
| **Tracked File Count** | Phase 3B.6 completion report stated `27` modified tracked files. | `git diff --stat` confirms **`26`** modified tracked files. |
