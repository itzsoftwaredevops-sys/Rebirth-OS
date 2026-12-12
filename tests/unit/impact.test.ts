import { describe, expect, it } from 'vitest';
import { aggregateImpactRecords } from '@/domain/impact';
import type { ImpactRecord } from '@/domain/types';
import { buildCsvContent, escapeCsvCell } from '@/lib/csv';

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
