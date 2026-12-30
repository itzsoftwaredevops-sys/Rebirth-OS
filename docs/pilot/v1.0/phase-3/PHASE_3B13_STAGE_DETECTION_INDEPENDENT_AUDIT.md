# Phase 3B.13 — Independent Audit: Stage A / Stage D Rules Detection

**Mode:** Strict Independent Audit (Read-Only) · **HEAD:** `138c5c5` · **Live Production:** `2feb021` (unchanged)
**Verdict:** **PARTIALLY VERIFIED — New Finding `AUD-3B13-1` (P2)**

## 1. Inspected Implementation
[`scripts/deploy-preflight-core.mjs`](../../../../scripts/deploy-preflight-core.mjs) (`detectRulesStageMarkers()`, lines 123–151):
- `hasLegacySignupBridge`: `/allow create:[\s\S]{0,600}!\('termsAcceptedAt' in request\.resource\.data\)\s*\|\|/.test(rulesText)`
- `hasLegacyLockBridge`: substring `!existsAfter(/databases/$(database)/documents/resourcePassportLocks/$(request.resource.data.resourceId))`
- `hasLegacyImpactReviewBridge`: substring `!('latestReviewEventId' in request.resource.data)`
- `hasStrictPublicEventListLock`: substring `allow list: if isPlatformAdmin();`
- `isStageA = hasLegacySignupBridge && hasLegacyLockBridge && hasLegacyImpactReviewBridge`
- `isStageD = !hasLegacySignupBridge && !hasLegacyLockBridge && !hasLegacyImpactReviewBridge && hasStrictPublicEventListLock`

## 2. Adversarial Probe Matrix (18 Probes)

| Probe Input | Expected | Actual | Result |
| :--- | :---: | :---: | :---: |
| Genuine Stage A file (`firestore.rules.stageA-expand`) | `A` | `A` | **PASS** |
| Genuine Stage D file (`firebase/firestore.rules`) | `D` | `D` | **PASS** |
| Live `2feb021` rules (`git show 2feb021:firebase/firestore.rules`) | `UNKNOWN` | `UNKNOWN` | **PASS** |
| Shared `preservesOriginalTermsAcceptedAt()` present in both files | No overlap misclassification | Confirmed (`A` / `D`) | **PASS** |
| Empty string / whitespace only / `null` (non-string) | `UNKNOWN` / throw | `UNKNOWN` / throw | **PASS** |
| First half of Stage A / first half of Stage D | `UNKNOWN` | `UNKNOWN` | **PASS** |
| Stage A with legacy impact bridge or lock bridge removed | `UNKNOWN` | `UNKNOWN` | **PASS** |
| Stage D with strict list lock removed / Stage D + Stage A signup comment | `UNKNOWN` | `UNKNOWN` | **PASS** |
| **Second half of Stage D (truncated file missing `rules_version` & `match /users`)** | `UNKNOWN` | **`D`** | **FAIL (`AUD-3B13-1`)** |
| **Stage A + Stage D concatenated (contradictory/mixed markers)** | `UNKNOWN` | **`A`** | **FAIL (`AUD-3B13-1`)** |
| **Minimal permissive non-REBIRTH file (`allow read, write: if true; allow list: if isPlatformAdmin();`)** | `UNKNOWN` | **`D`** | **FAIL (`AUD-3B13-1`)** |
| **Stage D with wide-open `match /{p=**} { allow read, write: if true; }` appended** | `UNKNOWN` | **`D`** | **FAIL (`AUD-3B13-1`)** |

Preflight path-binding probes (`evaluateDeploymentPreflight()`):
- Stage D path with Stage A content -> **BLOCKED**.
- Stage A path with Stage D content -> **BLOCKED**.
- Missing rules file (`null`) or renamed path (`firebase/firestore.rules.bak`) -> **BLOCKED**.

## 3. Finding `AUD-3B13-1` (P2)
`detectRulesStageMarkers()` correctly separates the two genuine repository files, and `evaluateDeploymentPreflight()` rejects wrong paths or swapped files. However, the detector itself fails open on truncated Stage D fragments, mixed Stage A + Stage D files (because `isStageA` does not require `!hasStrictPublicEventListLock`), and permissive/tampered files containing `allow list: if isPlatformAdmin();`.

**Recommended fix (for a future remediation phase):** Require structural anchors (`rules_version = '2';`, `match /users/`, `match /passports/`, `match /impactRecords/`, `match /publicPassports/`), enforce mutual exclusivity (`isStageA` must require `!hasStrictPublicEventListLock`), and reject wide-open catch-all rules (`allow read, write: if true`).
