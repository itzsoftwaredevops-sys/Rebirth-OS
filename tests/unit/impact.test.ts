import { describe, expect, it, vi } from 'vitest';
import {
  aggregateImpactRecords,
  deduplicateImpactRecords,
  isNetEligibleImpactRecord,
  isValidCanonicalResourceId,
  selectNetEligibleImpactRecords,
  selectNetExportImpactRecords,
} from '@/domain/impact';
import type { ImpactRecord } from '@/domain/types';
import { buildCsvContent, escapeCsvCell } from '@/lib/csv';

vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => ({ db: {} })),
}));

vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(async () => ({ id: 'imp-created-1' })),
  collection: vi.fn((_db, ...segments: string[]) => ({ path: segments.join('/') })),
  doc: vi.fn((...args: unknown[]) => {
    if (args.length === 1 && args[0] && typeof args[0] === 'object' && 'path' in args[0]) {
      return { id: 'rev-ev-mock-1', path: `${(args[0] as { path: string }).path}/rev-ev-mock-1` };
    }
    const [_db, ...segments] = args as [unknown, ...string[]];
    return { id: segments[segments.length - 1] ?? 'mock-doc', path: segments.join('/') };
  }),
  getCountFromServer: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(async () => ({ docs: [] })),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  writeBatch: vi.fn(() => ({
    set: vi.fn(),
    update: vi.fn(),
    commit: vi.fn(async () => undefined),
  })),
  deleteField: vi.fn(),
  serverTimestamp: vi.fn(() => 'MOCK_SERVER_TIMESTAMP'),
  Timestamp: {
    fromDate: vi.fn((d: Date) => ({
      seconds: Math.floor(d.getTime() / 1000),
      nanoseconds: 0,
      toDate: () => d,
    })),
  },
  runTransaction: vi.fn(async (_db, fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      get: vi.fn(async () => ({ exists: () => false })),
      set: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    }),
  ),
}));

import { createImpactRecord } from '@/services/impactService';
import { adminReviewImpactRecord } from '@/services/adminService';

describe('Impact aggregation & double-counting prevention', () => {
  const baseRecord: ImpactRecord = {
    id: 'imp-1',
    resourceId: 'res-1',
    passportId: 'pass-1',
    actorUid: 'u-1',
    organisationId: 'org-1',
    outcomeType: 'REPAIRED',
    estimatedWeightGrams: 1500,
    measuredWeightGrams: 1450,
    verifiedWeightGrams: null,
    economicValueMinor: 5000000,
    currencyCode: 'NGN',
    evidenceReference: 'slip-1',
    methodologyVersion: '1.0.0',
    verificationLevel: 'RECORDED',
    createdAt: '2026-12-10T10:00:00Z',
  };

  it('deduplicates records for the same resourceId and prioritizes INDEPENDENTLY_VERIFIED', () => {
    const verifiedDuplicate: ImpactRecord = {
      ...baseRecord,
      id: 'imp-2',
      verificationLevel: 'INDEPENDENTLY_VERIFIED',
      verifiedWeightGrams: 1440,
      createdAt: '2026-12-11T10:00:00Z',
    };

    const summary = aggregateImpactRecords([baseRecord, verifiedDuplicate]);
    expect(summary.totalDocumentedOutcomes).toBe(1);
    expect(summary.duplicateRecordsIgnored).toBe(1);
    expect(summary.verifiedOutcomeCount).toBe(1);
    expect(summary.recordedOutcomeCount).toBe(0);
    expect(summary.totalVerifiedWeightGrams).toBe(1440);
    expect(summary.economicValueByCurrencyMinor.NGN).toBe(5000000);
  });

  it('keeps estimated, measured, and verified weights strictly separated', () => {
    const summary = aggregateImpactRecords([baseRecord]);
    expect(summary.totalEstimatedWeightGrams).toBe(1500);
    expect(summary.totalMeasuredWeightGrams).toBe(1450);
    expect(summary.totalVerifiedWeightGrams).toBe(0);
    expect(summary.pendingReviewCount).toBe(1);
  });

  it('excludes REJECTED impact records from recovery totals while tracking rejectedRecordCount', () => {
    const rejected: ImpactRecord = {
      ...baseRecord,
      id: 'imp-rejected',
      resourceId: 'res-rejected',
      reviewStatus: 'REJECTED',
      reviewRationale: 'Duplicate or unsupported weighbridge claim.',
    };
    const correction: ImpactRecord = {
      ...baseRecord,
      id: 'imp-corr',
      resourceId: 'res-corr',
      reviewStatus: 'CORRECTION_REQUESTED',
    };
    const summary = aggregateImpactRecords([baseRecord, rejected, correction]);
    expect(summary.totalDocumentedOutcomes).toBe(2);
    expect(summary.rejectedRecordCount).toBe(1);
    expect(summary.correctionRequestedCount).toBe(1);
    expect(summary.pendingReviewCount).toBe(1);
  });

  it('filters REJECTED before deduplicating so a rejected newer duplicate never masks an older valid outcome (E-1)', () => {
    const validOlder: ImpactRecord = {
      ...baseRecord,
      id: 'imp-valid-older',
      verificationLevel: 'ATTESTED',
      reviewStatus: 'APPROVED',
      verifiedWeightGrams: 1450,
      createdAt: '2026-12-10T10:00:00Z',
    };
    const rejectedNewer: ImpactRecord = {
      ...baseRecord,
      id: 'imp-rejected-newer',
      verificationLevel: 'ATTESTED',
      reviewStatus: 'REJECTED',
      verifiedWeightGrams: null,
      createdAt: '2026-12-11T10:00:00Z',
    };

    const summary = aggregateImpactRecords([validOlder, rejectedNewer]);
    expect(summary.totalDocumentedOutcomes).toBe(1);
    expect(summary.approvedOutcomeCount).toBe(1);
    expect(summary.rejectedRecordCount).toBe(1);
    expect(summary.attestedOutcomeCount).toBe(1);
  });

  it('selectNetExportImpactRecords returns only evidenced, approved, deduplicated records (E-1)', () => {
    const approvedDupLow: ImpactRecord = {
      ...baseRecord,
      id: 'imp-app-low',
      reviewStatus: 'APPROVED',
      verificationLevel: 'RECORDED',
      evidenceReference: 'SLIP-100',
      createdAt: '2026-12-10T10:00:00Z',
    };
    const approvedDupHigh: ImpactRecord = {
      ...baseRecord,
      id: 'imp-app-high',
      reviewStatus: 'APPROVED',
      verificationLevel: 'INDEPENDENTLY_VERIFIED',
      verifiedWeightGrams: 1450,
      evidenceReference: 'WEIGH-100',
      createdAt: '2026-12-11T10:00:00Z',
    };
    const pendingDraft: ImpactRecord = {
      ...baseRecord,
      id: 'imp-pending',
      resourceId: 'res-2',
      reviewStatus: 'PENDING_REVIEW',
      evidenceReference: 'SLIP-200',
    };
    const missingEvidenceApproved: ImpactRecord = {
      ...baseRecord,
      id: 'imp-no-ev-legacy',
      resourceId: 'res-3',
      reviewStatus: 'APPROVED',
      evidenceReference: ' ',
    };
    const rejectedRec: ImpactRecord = {
      ...baseRecord,
      id: 'imp-rej',
      resourceId: 'res-4',
      reviewStatus: 'REJECTED',
      evidenceReference: 'SLIP-400',
    };

    const net = selectNetExportImpactRecords([
      approvedDupLow,
      approvedDupHigh,
      pendingDraft,
      missingEvidenceApproved,
      rejectedRec,
    ]);
    expect(net).toHaveLength(1);
    expect(net[0]?.id).toBe('imp-app-high');
    expect(selectNetExportImpactRecords([])).toEqual([]);
  });

  it('maintains DOM-P8 exact consistency between aggregateImpactRecords Net metrics and selectNetExportImpactRecords', () => {
    // Empty dataset
    const emptyAgg = aggregateImpactRecords([]);
    expect(emptyAgg.approvedOutcomeCount).toBe(0);
    expect(emptyAgg.totalVerifiedWeightGrams).toBe(0);
    expect(selectNetExportImpactRecords([])).toEqual([]);

    // Mixed scenarios:
    // 1. res-pending-newer: older APPROVED ATTESTED vs newer PENDING_REVIEW ATTESTED
    // 2. res-rej-newer: older APPROVED vs newer REJECTED
    // 3. res-multi-app: multiple APPROVED across ATTESTED and INDEPENDENTLY_VERIFIED
    // 4. res-bad-ev: APPROVED but incomplete evidence (< 3 chars)
    // 5. res-no-wt: APPROVED with evidence but missing verified/measured weight (0 / null)
    const dataset: ImpactRecord[] = [
      {
        ...baseRecord,
        id: 'old-app-pending-dup',
        resourceId: 'res-pending-newer',
        outcomeType: 'REPAIRED',
        verificationLevel: 'ATTESTED',
        reviewStatus: 'APPROVED',
        evidenceReference: 'SLIP-P1',
        measuredWeightGrams: 1200,
        verifiedWeightGrams: 1200,
        economicValueMinor: 25000,
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        ...baseRecord,
        id: 'new-pending-dup',
        resourceId: 'res-pending-newer',
        outcomeType: 'REPAIRED',
        verificationLevel: 'ATTESTED',
        reviewStatus: 'PENDING_REVIEW',
        evidenceReference: 'SLIP-P2',
        measuredWeightGrams: 1200,
        verifiedWeightGrams: null,
        createdAt: '2026-12-02T10:00:00Z',
      },
      {
        ...baseRecord,
        id: 'old-app-rej-dup',
        resourceId: 'res-rej-newer',
        outcomeType: 'REUSED',
        verificationLevel: 'ATTESTED',
        reviewStatus: 'APPROVED',
        evidenceReference: 'SLIP-R1',
        measuredWeightGrams: 800,
        verifiedWeightGrams: 800,
        economicValueMinor: 15000,
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        ...baseRecord,
        id: 'new-rej-dup',
        resourceId: 'res-rej-newer',
        outcomeType: 'REUSED',
        verificationLevel: 'ATTESTED',
        reviewStatus: 'REJECTED',
        evidenceReference: 'SLIP-R2',
        createdAt: '2026-12-03T10:00:00Z',
      },
      {
        ...baseRecord,
        id: 'multi-att',
        resourceId: 'res-multi-app',
        outcomeType: 'REFURBISHED',
        verificationLevel: 'ATTESTED',
        reviewStatus: 'APPROVED',
        evidenceReference: 'SLIP-M1',
        measuredWeightGrams: 2000,
        verifiedWeightGrams: 2000,
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        ...baseRecord,
        id: 'multi-ver',
        resourceId: 'res-multi-app',
        outcomeType: 'REFURBISHED',
        verificationLevel: 'INDEPENDENTLY_VERIFIED',
        reviewStatus: 'APPROVED',
        evidenceReference: 'SLIP-M2',
        measuredWeightGrams: 2000,
        verifiedWeightGrams: 2100,
        economicValueMinor: 80000,
        createdAt: '2026-12-04T10:00:00Z',
      },
      {
        ...baseRecord,
        id: 'bad-ev',
        resourceId: 'res-bad-ev',
        reviewStatus: 'APPROVED',
        evidenceReference: 'no',
        verifiedWeightGrams: 900,
      },
      {
        ...baseRecord,
        id: 'no-wt',
        resourceId: 'res-no-wt',
        reviewStatus: 'APPROVED',
        evidenceReference: 'SLIP-NOWT',
        measuredWeightGrams: null,
        verifiedWeightGrams: null,
      },
    ];

    const netCsv = selectNetExportImpactRecords(dataset);
    const netDirect = selectNetEligibleImpactRecords(dataset);
    const summary = aggregateImpactRecords(dataset);

    expect(netCsv).toEqual(netDirect);
    expect(netCsv.map((r) => r.id)).toEqual(['multi-ver', 'old-app-pending-dup', 'old-app-rej-dup']);
    expect(summary.approvedOutcomeCount).toBe(netCsv.length);
    expect(summary.totalVerifiedWeightGrams).toBe(1200 + 800 + 2100);
    expect(summary.netCountsByOutcome).toEqual({
      REUSED: 1,
      REPAIRED: 1,
      REFURBISHED: 1,
      RECYCLED: 0,
    });
    expect(summary.rejectedRecordCount).toBe(1);
    expect(summary.malformedRecordCount).toBe(0);
    expect(summary.pendingReviewCount).toBe(0);
  });

  it('AUD-3B11-7 validates resourceId before rejected-outcome counting without double-counting malformed rows', () => {
    const dataset: ImpactRecord[] = [
      {
        ...baseRecord,
        id: 'bad-rej-ws',
        resourceId: '   ',
        reviewStatus: 'REJECTED',
        evidenceReference: 'SLIP-BAD1',
      },
      {
        ...baseRecord,
        id: 'bad-rej-trailing-ws',
        resourceId: 'res-valid ',
        reviewStatus: 'REJECTED',
        evidenceReference: 'SLIP-BAD2',
      },
      {
        ...baseRecord,
        id: 'bad-pending-slash',
        resourceId: 'res/escape',
        reviewStatus: 'PENDING_REVIEW',
        evidenceReference: 'SLIP-BAD3',
      },
      {
        ...baseRecord,
        id: 'valid-rej-1',
        resourceId: 'res-valid',
        reviewStatus: 'REJECTED',
        evidenceReference: 'SLIP-REJ1',
      },
      {
        ...baseRecord,
        id: 'valid-rej-2',
        resourceId: 'res-valid',
        reviewStatus: 'REJECTED',
        evidenceReference: 'SLIP-REJ2',
      },
      {
        ...baseRecord,
        id: 'valid-app-1',
        resourceId: 'res-valid',
        reviewStatus: 'APPROVED',
        verificationLevel: 'INDEPENDENTLY_VERIFIED',
        evidenceReference: 'SLIP-OK1',
        measuredWeightGrams: 1000,
        verifiedWeightGrams: 1000,
      },
      {
        ...baseRecord,
        id: 'valid-pending-other',
        resourceId: 'res-other',
        reviewStatus: 'PENDING_REVIEW',
        evidenceReference: 'SLIP-PEND1',
      },
    ];

    const summary = aggregateImpactRecords(dataset);
    const netCsv = selectNetExportImpactRecords(dataset);

    expect(summary.malformedRecordCount).toBe(3);
    expect(summary.rejectedRecordCount).toBe(2);
    expect(summary.pendingReviewCount).toBe(1);
    expect(summary.approvedOutcomeCount).toBe(1);
    expect(summary.duplicateRecordsIgnored).toBe(0);
    expect(netCsv.map((r) => r.id)).toEqual(['valid-app-1']);
    expect(summary.totalVerifiedWeightGrams).toBe(1000);
  });
});

describe('CSV export & formula-injection safety', () => {
  it('escapes quotes, commas, and neutralizes spreadsheet formula prefixes', () => {
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell('=CMD|evil')).toBe("'=CMD|evil");
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");

    const csv = buildCsvContent(['name', 'value'], [{ name: 'Laptop, Dell', value: 1200 }]);
    expect(csv).toBe('name,value\n"Laptop, Dell",1200');
  });
});

describe('MET-01 Impact integrity service guards', () => {
  it('rejects non-positive or non-integer measuredWeightGrams and negative economicValueMinor on creation', async () => {
    await expect(
      createImpactRecord({
        resourceId: 'res-1',
        passportId: 'pass-1',
        actorUid: 'u-1',
        organisationId: null,
        outcomeType: 'REPAIRED',
        estimatedWeightGrams: 1200,
        measuredWeightGrams: 0,
        economicValueMinor: 1000,
        currencyCode: 'NGN',
        evidenceReference: 'slip-1',
        verificationLevel: 'RECORDED',
      }),
    ).rejects.toThrow(/positive whole number/);

    await expect(
      createImpactRecord({
        resourceId: 'res-1',
        passportId: 'pass-1',
        actorUid: 'u-1',
        organisationId: null,
        outcomeType: 'REPAIRED',
        estimatedWeightGrams: 1200,
        measuredWeightGrams: 12.5,
        economicValueMinor: 1000,
        currencyCode: 'NGN',
        evidenceReference: 'slip-1',
        verificationLevel: 'RECORDED',
      }),
    ).rejects.toThrow(/positive whole number/);

    await expect(
      createImpactRecord({
        resourceId: 'res-1',
        passportId: 'pass-1',
        actorUid: 'u-1',
        organisationId: null,
        outcomeType: 'REPAIRED',
        estimatedWeightGrams: 1200,
        measuredWeightGrams: 1000,
        economicValueMinor: -5,
        currencyCode: 'NGN',
        evidenceReference: 'slip-1',
        verificationLevel: 'RECORDED',
      }),
    ).rejects.toThrow(/cannot be negative/);
  });

  it('prevents admin APPROVED decision when documentary evidenceReference or positive verified/measured mass is missing', async () => {
    const missingEvidenceRecord: ImpactRecord = {
      id: 'imp-no-ev',
      resourceId: 'res-1',
      passportId: 'pass-1',
      actorUid: 'u-submitter',
      organisationId: null,
      outcomeType: 'RECOVERED' as unknown as ImpactRecord['outcomeType'],
      estimatedWeightGrams: 1200,
      measuredWeightGrams: 1100,
      verifiedWeightGrams: null,
      economicValueMinor: 0,
      currencyCode: 'NGN',
      evidenceReference: null,
      methodologyVersion: '1.0.0',
      verificationLevel: 'RECORDED',
      createdAt: '2026-12-12T00:00:00Z',
    };

    await expect(
      adminReviewImpactRecord({
        record: missingEvidenceRecord,
        decision: 'APPROVED',
        reviewerUid: 'admin-1',
        rationale: 'Checking evidence gate enforcement.',
        verifiedWeightGrams: 1100,
      }),
    ).rejects.toThrow(/documentary evidence reference/);

    const missingWeightRecord: ImpactRecord = {
      ...missingEvidenceRecord,
      evidenceReference: 'WEIGH-2026-001',
      measuredWeightGrams: null,
    };

    await expect(
      adminReviewImpactRecord({
        record: missingWeightRecord,
        decision: 'APPROVED',
        reviewerUid: 'admin-1',
        rationale: 'Checking positive weight gate.',
        verifiedWeightGrams: null,
      }),
    ).rejects.toThrow(/positive verified or measured mass/);
  });

  it('allows admin APPROVED decision when documentary evidenceReference and positive weight are present', async () => {
    const validRecord: ImpactRecord = {
      id: 'imp-ok',
      resourceId: 'res-1',
      passportId: 'pass-1',
      actorUid: 'u-submitter',
      organisationId: null,
      outcomeType: 'REPAIRED',
      estimatedWeightGrams: 1200,
      measuredWeightGrams: 1100,
      verifiedWeightGrams: null,
      economicValueMinor: 50000,
      currencyCode: 'NGN',
      evidenceReference: 'WEIGH-2026-002',
      methodologyVersion: '1.0.0',
      verificationLevel: 'ATTESTED',
      createdAt: '2026-12-12T00:00:00Z',
    };

    await expect(
      adminReviewImpactRecord({
        record: validRecord,
        decision: 'APPROVED',
        reviewerUid: 'admin-1',
        rationale: 'Verified weighbridge receipt matches serial log.',
        verifiedWeightGrams: 1100,
      }),
    ).resolves.toBeUndefined();
  });

  describe('RT_DOM_3 Canonical resourceId validation across Net eligibility, aggregation & export', () => {
    const approvedRecord: ImpactRecord = {
      id: 'imp-canon-ok',
      resourceId: 'res-canon-1',
      passportId: 'pass-1',
      actorUid: 'u-1',
      organisationId: 'org-1',
      outcomeType: 'REPAIRED',
      estimatedWeightGrams: 1200,
      measuredWeightGrams: 1200,
      verifiedWeightGrams: 1200,
      economicValueMinor: 50000,
      currencyCode: 'NGN',
      evidenceReference: 'DOC-900',
      methodologyVersion: '1.0.0',
      verificationLevel: 'INDEPENDENTLY_VERIFIED',
      reviewStatus: 'APPROVED',
      createdAt: '2026-12-12T00:00:00Z',
    };

    it('rejects missing, empty, whitespace-only, padded, path-traversal, and invalid-type resourceIds consistently', () => {
      const badIds = ['', '   ', ' res-1', 'res-1 ', 'res/sub', '../escape', undefined, null, 123];
      for (const badId of badIds) {
        expect(isValidCanonicalResourceId(badId)).toBe(false);
        const rec = { ...approvedRecord, resourceId: badId as unknown as string };
        expect(isNetEligibleImpactRecord(rec)).toBe(false);
        expect(selectNetEligibleImpactRecords([rec])).toEqual([]);
        expect(selectNetExportImpactRecords([rec])).toEqual([]);
        expect(deduplicateImpactRecords([rec]).authoritative).toEqual([]);
        const summary = aggregateImpactRecords([rec]);
        expect(summary.approvedOutcomeCount).toBe(0);
        expect(summary.totalDocumentedOutcomes).toBe(0);
      }

      expect(isValidCanonicalResourceId('res-valid_01.a')).toBe(true);
      const validSummary = aggregateImpactRecords([
        approvedRecord,
        { ...approvedRecord, id: 'imp-ws', resourceId: '   ' },
        { ...approvedRecord, id: 'imp-padded', resourceId: ' res-canon-1 ' },
      ]);
      expect(validSummary.approvedOutcomeCount).toBe(1);
      expect(selectNetExportImpactRecords([approvedRecord, { ...approvedRecord, id: 'imp-ws', resourceId: '   ' }])).toHaveLength(1);
    });
  });
});
