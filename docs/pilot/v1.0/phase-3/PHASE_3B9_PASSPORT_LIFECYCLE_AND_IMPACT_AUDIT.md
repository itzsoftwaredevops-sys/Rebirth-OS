# REBIRTH OS — Phase 3B.9: Passport Lifecycle & Impact Security Audit (`ADV-4`, `ADV-7a/b`, `DOM-P8`)

**Audit Date (UTC):** `2026-12-12T19:16Z`  
**Inspected Files:** [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L371-L390), [`firebase/firestore.rules`](../../../../firebase/firestore.rules#L733-L788), [`src/domain/impact.ts`](../../../../src/domain/impact.ts#L37-L160), [`src/features/impact/ImpactAnalyticsPage.tsx`](../../../../src/features/impact/ImpactAnalyticsPage.tsx)

---

## 1. Verified Phase 3B.8 Fixes

1. **`ADV-4` — Initial Passport Lifecycle Guard (`firebase/firestore.rules` L380–382):**
   - `passports` `allow create` restricts `currentStatus in ['REGISTERED', 'ASSESSED']`, enforces equality with `get(/databases/$(database)/documents/resources/$(request.resource.data.resourceId)).data.lifecycleStatus`, and mandates `finalOutcome == null`.
   - Scenario K (`firestore.rules.test.ts`) confirms all 11 forbidden initial statuses and forged non-null `finalOutcome` are **DENIED**. Disposition: **`VERIFIED`**.
2. **`ADV-7a` & `ADV-7b` — Impact Evidence Preservation & Create Tier Guard (`L733–788`):**
   - Admin bypass was removed from `impactRecords` create (`verificationLevel in ['RECORDED', 'ATTESTED']`).
   - Update rule binds resulting `request.resource.data.evidenceReference` and locks `evidenceReference == resource.data.evidenceReference` (`L756, L783`) while requiring `INDEPENDENTLY_VERIFIED => reviewStatus == 'APPROVED'`.
   - Scenario L proves clearing or whitening `evidenceReference` on approval, setting `INDEPENDENTLY_VERIFIED` while unapproved, and pre-verified admin creation are **DENIED**.
3. **`DOM-P8` — Shared Net Eligibility Priority (`src/domain/impact.ts` L37–127):**
   - `compareImpactPriority()` ranks `isNetEligibleImpactRecord()` strictly before verification tier and timestamp, preventing newer `PENDING_REVIEW` submissions from shadowing older `APPROVED` `ATTESTED` records.
   - `impact.test.ts` (`10/10` passed) confirms `aggregateImpactRecords()` Net totals/counts match `selectNetExportImpactRecords()` identically.

---

## 2. Independent Red-Team Probes (`RT4a` & `RT_DOM_3`)

| Probe ID | Test Vector | Observed Result | Severity & Impact |
| :--- | :--- | :--- | :---: |
| **`RT4a`** *(Rules Emulator)* | Independent reviewer (`PLATFORM_ADMIN`) calls `updateDoc` on a pending `impactRecords` doc to approve (`reviewStatus: 'APPROVED'`) **while simultaneously setting** `measuredWeightGrams: -500`, reordering prior `reviewHistory` elements (`hasAll()`), and writing a backdated `reviewedAt: '1999-01-01T00:00:00Z'` | **`ALLOWED`** (`exit 0` on direct SDK write) | **P2 (`RT-IMP-1`):** `firebase/firestore.rules` (`L751–775`) leaves `measuredWeightGrams` unguarded/mutable during review, uses order-insensitive `hasAll()` instead of exact prefix equality on `reviewHistory`, and only checks `reviewedAt is string` rather than `>= createdAt` / format bounds. |
| **`RT_DOM_3`** *(Domain ESBuild)* | Passed an `APPROVED` impact record with `evidenceReference: "DOC-123"`, `measuredWeightGrams: 1000`, and `resourceId: "   "` (whitespace) into `selectNetEligibleImpactRecords()` / `isNetEligibleImpactRecord()` | Returned **`1`** eligible record | **P3 (`RT_DOM_3`):** `isNetEligibleImpactRecord()` (`src/domain/impact.ts` L37–51) omits a non-empty trimmed `resourceId` check, allowing synthetic whitespace-`resourceId` records into Net totals if injected offline or manually. |

---

## 3. Conclusion

- **`ADV-4`**, **`ADV-7b`**, and **`DOM-P8`** core fixes are **`VERIFIED`**.
- **`ADV-7a` / `F03-4` (`impactRecords` review hardening)** is **`PARTIALLY VERIFIED`** due to **`RT-IMP-1`** (`measuredWeightGrams: -500` mutation during admin review and unvalidated `reviewedAt` / prior `reviewHistory` ordering), plus minor domain guard gap **`RT_DOM_3`** (whitespace `resourceId`). Neither defect breaks Spark deployment compatibility, and normal UI flows compute valid inputs, so they are logged cleanly as P2/P3 hardening items.
