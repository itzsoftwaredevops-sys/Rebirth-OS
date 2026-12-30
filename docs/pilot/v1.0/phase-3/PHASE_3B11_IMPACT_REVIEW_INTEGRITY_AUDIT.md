# REBIRTH OS — Phase 3B.11: Impact Review Integrity Audit (`RT-IMP-1`)

**Audit Date (UTC):** `2026-12-12T21:40Z`  
**Inspected Files:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L755-L845), [`firestore.rules.stageA-expand`](rollout/firestore.rules.stageA-expand), [`src/services/adminService.ts`](../../../../src/services/adminService.ts#L335), [`tests/security/firestore.rules.test.ts`](../../../../tests/security/firestore.rules.test.ts)  
**Overall Disposition:** **`PARTIALLY VERIFIED`** *(Authoritative `reviewedAt == request.time`, immutable measurements/evidence, `List.concat()` exact prefix, & concurrent `runTransaction` verified; P2 `reviewHistory[last]` key-whitelist & client Timestamp note `AUD-3B11-5` identified)*

---

## 1. Direct-SDK Firestore Emulator Probes (`probe3b11.mjs`)

| Probe ID | Attack / Boundary Scenario | Observed Result | Assessment |
| :--- | :--- | :--- | :---: |
| **`IMP_clientTimestampParent`** | Admin attempts `updateDoc` setting top-level `reviewedAt: Timestamp.fromDate(...)` instead of `serverTimestamp()` | `DENIED:permission-denied` (`L789`) | **VERIFIED** *(Authoritative top-level timestamp cannot be forged by any client)* |
| **`IMP_historyMinus125s`** | Admin supplies `reviewHistory[0].reviewedAt` at `now - 125s` (outside `-2m`) | `DENIED:permission-denied` (`L782`) | **VERIFIED** |
| **`IMP_historyPlus125s`** | Admin supplies `reviewHistory[0].reviewedAt` at `now + 125s` (outside `+2m`) | `DENIED:permission-denied` (`L782`) | **VERIFIED** |
| **`IMP_invalidDecision`** | Admin attempts invalid decision string `'HACKED'` | `DENIED:permission-denied` (`L782`) | **VERIFIED** |
| **`IMP_concurrentTx`** | Two independent admins (`adm1`, `adm2`) race `runTransaction()` reviews on `imp-conc` | `statuses: ['rejected', 'fulfilled']`, `finalHistoryLen: 1` | **VERIFIED** *(Transaction prevents history loss or double-write corruption cleanly)* |
| **`IMP_historyMinus90sWithExtraKey`** | Direct-SDK admin submits `reviewedAt: serverTimestamp()` while setting `reviewHistory[0].reviewedAt` to `now - 90s` AND adding `injectedKey: 'extra'` inside the map | **`ALLOWED`** | **`AUD-3B11-5` (P2)** *(Explained below)* |

---

## 2. Timestamp Authority & `AUD-3B11-5` (P2) Technical Findings

1. **Authoritative Document Timestamp (`reviewedAt`):** Top-level `impactRecords.reviewedAt` enforces `request.resource.data.reviewedAt == request.time` (`firebase/firestore.rules` L801), guaranteeing it is **strictly server-controlled** and displayed via [`ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx#L162) CSV export.
2. **`±2m` Array-Element Window Trade-off:** Because Cloud Firestore SDK rejects `serverTimestamp()` inside array elements, `reviewHistory[last].reviewedAt` uses `Timestamp.fromDate(new Date())` bounded by `±2m` (`duration.value(2, 'm')`) of `request.time`. Within that `±120s` tolerance, a malicious admin using the direct SDK *can* shift `reviewHistory[last].reviewedAt` (up to `~119s`, though constrained monotonically `>=` any prior entry). Importantly, [`AdminPages.tsx`](../../../../src/features/admin/AdminPages.tsx#L926) renders `h.reviewedAt` directly in the Audit Decision History UI — if stricter server authority is required for array history timestamps, audit history should rely on `reviewedAt` (`request.time`) / an append-only subcollection (`serverTimestamp()`) or narrow the tolerance window cleanly.
3. **Missing Map Key Whitelist on `reviewHistory[last]` (`AUD-3B11-5`):** `IMP_historyMinus90sWithExtraKey` proved `reviewHistory[last]` lacks `.keys().hasOnly(['decision', 'reviewerUid', 'rationale', 'verifiedWeightGrams', 'reviewedAt'])`, allowing extra unvalidated fields inside history entries.
