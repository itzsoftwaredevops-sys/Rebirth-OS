# REBIRTH OS — Phase 3B.11: Public Passport Privacy Audit (`RT-PRIV-1`)

**Audit Date (UTC):** `2026-12-12T21:40Z`  
**Inspected Files:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L87-L590), [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand), [`src/domain/privacy.ts`](../../../../src/domain/privacy.ts), [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts) (Scenario O)  
**Overall Disposition:** **`PARTIALLY VERIFIED`** *(Backing-passport visibility/status/missing/deleted checks, `HTTPS`/`WWW` URL & decimal/DMS GPS blocking, and `14.0-inch`/`15.6 inch` measurement allowlisting verified; P2 nested ghost-event `list` & non-HTTP scheme gap `AUD-3B11-6` identified)*

---

## 1. Direct-SDK Firestore Emulator Probes (`probe3b11.mjs` & Scenario O)

| Probe ID | Attack / Edge Scenario | Observed Result | Assessment |
| :--- | :--- | :--- | :---: |
| **`PRIV_privateGet`** | Unauthenticated `getDoc` on `publicPassports/REB-PRIV` (`publicVisibility: 'PRIVATE'`) | `DENIED:permission-denied` | **VERIFIED** |
| **`PRIV_cancelledGet` / `PRIV_suspendedGet`** | Unauthenticated `getDoc` when backing passport is `CANCELLED` or `SUSPENDED` | `DENIED:permission-denied` | **VERIFIED** |
| **`Scenario O`** | Stale orphan, `REVOKED`, deleted backing passport (`deleteDoc`), & mismatched `passportNumber` | All `DENIED` (both `getDoc` & `events`); missing doc cleanly `{ exists: false }` | **VERIFIED** |
| **`PRIV_ghostEventGet`** | Unauthenticated `getDoc` on `publicPassports/REB-PUB/events/ev-ghost` lacking backing private event | `DENIED:permission-denied` | **VERIFIED** |
| **`PRIV_ghostEventList`** | Unauthenticated `getDocs(collection(anon, 'publicPassports/REB-PUB/events'))` when orphaned `ev-ghost` exists under a `PUBLIC` parent | **`ALLOWED`** returning `['ev-ghost', 'ev-real']` | **`AUD-3B11-6` (P2)** |
| **`PRIV_dmsLower`** | Lowercase DMS GPS (`"Laptop 11°45'22\"n 9°20'15\"e"`) direct write | `DENIED:permission-denied` | **VERIFIED** |
| **`PRIV_spec14` / `Scenario O`** | Realistic specs `"HP ProBook 450 G8 14.0-inch 2.3GHz"` & `"Dell Latitude 15.6 inch 16GB RAM 2.40GHz"` | `ALLOWED` | **VERIFIED** *(No false positive)* |
| **`PRIV_ftpUrl`** | Direct-SDK `updateDoc` writing non-HTTP scheme `"Laptop ftp://evil.test/leak"` | **`ALLOWED`** | **`AUD-3B11-6` (P2)** |

---

## 2. Residual Findings Summary (`AUD-3B11-6` — P2)

1. **Orphaned Event Exposure via `list`:** `publicPassports/{num}/events/{eventId}` `allow get` verifies `exists(.../passports/{id}/events/{eventId})`, but `allow list` validates only the parent passport (`isPubliclyReadableBackingPassport()`), so any legacy or malformed ghost event lacking a backing private event would still appear in a collection `list` query (`getDocs`). *(Note: Cloud Firestore Rules `allow list` cannot execute per-document `exists(resource.id)` across variable query sizes without exceeding Rules lookup constraints; deletion/cleanup on private event mutation + keeping event mirrors atomic inside transactions is the operational control.)*
2. **Non-HTTP URL Schemes (`ftp://`, `mailto:`, `tel:`):** `hasNoPublicPiiPattern()` matches `https?://`, `www.`, `wa.me/`, and `t.me/`, leaving `ftp://`, `mailto:`, or `tel:` schemes unchecked at the Rules regex level.
