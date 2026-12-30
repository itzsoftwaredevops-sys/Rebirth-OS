# REBIRTH OS — Phase 3B.11: Error Sanitisation Adversarial Audit (`RT-ERR-1`)

**Audit Date (UTC):** `2026-12-12T21:40Z`  
**Inspected Files:** [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts), [`src/services/adminService.ts`](../../../../src/services/adminService.ts), [`src/features/admin/AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx), [`tests/unit/publicPrivacy.test.ts`](../../../../tests/unit/publicPrivacy.test.ts)  
**Overall Disposition:** **`VERIFIED`**

---

## 1. Adversarial Challenge Results (`AUD_ERR_1` + `publicPrivacy.test.ts`)

| Attack Vector | Input Error Supplied to `sanitizeFirestoreError(err, 'FALLBACK')` | Observed Output | Status |
| :--- | :--- | :--- | :---: |
| **Unprefixed `invalid-argument`** | `Error("invalid-argument: Document field foo.bar has unsupported value")` | `"The submitted data is invalid or contains an unsupported field value. Please check your entries and try again."` | **VERIFIED** |
| **Unprefixed `not-found` + path** | `Error("not-found: No document to update: users/uid-1")` | `"The requested record could not be found or is no longer available."` | **VERIFIED** |
| **Nested `cause` leaking paths/project IDs** | `Error("Wrapper", { cause: Error("projects/rebirth-os/databases/(default)/documents/users/secret") })` | `"FALLBACK"` *(fail-closed)* | **VERIFIED** |
| **Nested `cause` permission error** | `Error("Wrapper", { cause: Error("permission-denied") })` | `"FALLBACK"` *(does not leak outer/inner internals)* | **VERIFIED** |
| **User private email in unrecognised error** | `Error("User email john.doe@secret.ng failed check")` | `"FALLBACK"` *(fail-closed)* | **VERIFIED** |
| **Arbitrary non-Error `{ code, message }`** | `{ code: 'permission-denied', message: 'secret' }` | `"FALLBACK"` *(fail-closed)* | **VERIFIED** |
| **Explicit `UserFacingValidationError`** | `UserFacingValidationError("Provide an evidence rationale (at least 5 characters).")` | `"Provide an evidence rationale (at least 5 characters)."` | **VERIFIED** |

---

## 2. Conclusion

[`sanitizeFirestoreError()`](../../../../src/domain/privacy.ts) fails closed across all unrecognised errors, nested error causes, non-`Error` objects, project IDs, console/index URLs, document paths, stack traces, and private field values. **`RT-ERR-1`** is independently **`VERIFIED`**.
