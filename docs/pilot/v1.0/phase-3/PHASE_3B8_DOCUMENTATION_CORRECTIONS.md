# REBIRTH OS — Phase 3B.8: Documentation Corrections Addendum

**Date (UTC):** `2026-12-12T18:30Z`  
**Preservation Rule:** Historical Phase 3B.6 and Phase 3B.7 markdown files are preserved unaltered; this addendum documents exact factual corrections against inspected source code and Git state.

---

## Corrected Factual Statements (Superseding Phase 3B.6 Prose Discrepancies Identified in Phase 3B.7)

| Subject | Inaccurate Phase 3B.6 Statement | Authoritative Truth in Actual Code / Git |
| :--- | :--- | :--- |
| **`resourcePassportLocks` Deletion** | [`PHASE_3B6_C4_PASSPORT_UNIQUENESS_REMEDIATION.md`](PHASE_3B6_C4_PASSPORT_UNIQUENESS_REMEDIATION.md) L28 claimed `allow update, delete: if false`. | [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L367-L368) specifies **`allow update: if false; allow delete: if isSuperAdmin();`** (only updates are universally disabled; `SUPER_ADMIN` retains emergency cleanup delete access). |
| **Partner `null` Expiry Classification** | [`PHASE_3B6_IMPACT_REPORTING_REMEDIATION.md`](PHASE_3B6_IMPACT_REPORTING_REMEDIATION.md) L27 stated `verificationExpiresAt` null counted as Active Verified. | [`src/services/adminService.ts`](../../../../src/services/adminService.ts#L782-L787) enforces `typeof expiresAt === 'string' && expiresAt > nowIso` — **fail-closed**, classifying `null` or missing `verificationExpiresAt` as **`expired += 1`**. |
| **`@` Public Location & Title Pattern** | [`PHASE_3B6_FIRESTORE_RULES_HARDENING.md`](PHASE_3B6_FIRESTORE_RULES_HARDENING.md) & [`PHASE_3B6_PUBLIC_PRIVACY_REMEDIATION.md`](PHASE_3B6_PUBLIC_PRIVACY_REMEDIATION.md) claimed Rules blocked `'@'`, whereas Phase 3B.6 Rules used `!matches('.*@.*\\..*')`. | **Resolved & Verified in Phase 3B.8:** Rules now use RE2 dotall helper `hasNoPublicPiiPattern(val)` (`!matches('(?s).*@.*')`, URLs, phones) across `publicPassports` (`resourceTitle`, `manufacturer`, `model`), `publicPassports/events.location`, and `stakeholderInterviews`. |
| **Phase 3B.6 Modified Tracked File Count** | Phase 3B.6 completion report stated `27` modified tracked files. | `git diff --stat` vs `138c5c5` prior to Phase 3B.7 confirmed **`26` modified tracked files** (note `PHASE_3A_MASTER_GAP_REGISTER.md` itself lies inside untracked `docs/pilot/v1.0/phase-3/`). |
| **Stage A Expand File Location (`H-1`)** | Note operational location distinction in rollout runbooks. | [`firebase.json`](../../../../firebase.json#L3) references `"rules": "firebase/firestore.rules"`, whereas Stage A Expand Rules are stored at [`docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand) and require an explicit temporary swap / verification check when executing Stage A under operator supervision. |
