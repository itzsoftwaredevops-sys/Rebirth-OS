import type { ImpactRecord, RecoveryOutcomeType, VerificationLevel } from './types';

export const IMPACT_METHODOLOGY_VERSION = '1.0.0';

const VERIFICATION_RANK: Record<VerificationLevel, number> = {
  RECORDED: 1,
  ATTESTED: 2,
  INDEPENDENTLY_VERIFIED: 3,
};

export interface ImpactSummary {
  methodologyVersion: string;
  totalDocumentedOutcomes: number;
  verifiedOutcomeCount: number;
  attestedOutcomeCount: number;
  recordedOutcomeCount: number;
  countsByOutcome: Record<RecoveryOutcomeType, number>;
  totalEstimatedWeightGrams: number;
  totalMeasuredWeightGrams: number;
  totalVerifiedWeightGrams: number;
  economicValueByCurrencyMinor: Record<string, number>;
  deduplicatedRecordCount: number;
  duplicateRecordsIgnored: number;
  pendingReviewCount: number;
  correctionRequestedCount: number;
  rejectedRecordCount: number;
}

/**
 * Deduplicates impact records by resourceId so the same asset is never double-counted
 * across multiple organisations or lifecycle events. Keeps the highest verification tier
 * (and most recent record on ties).
 */
export function deduplicateImpactRecords(records: readonly ImpactRecord[]): {
  authoritative: ImpactRecord[];
  ignoredCount: number;
} {
  const byResource = new Map<string, ImpactRecord>();

  for (const record of records) {
    const existing = byResource.get(record.resourceId);
    if (!existing) {
      byResource.set(record.resourceId, record);
      continue;
    }

    const existingRank = VERIFICATION_RANK[existing.verificationLevel];
    const incomingRank = VERIFICATION_RANK[record.verificationLevel];

    if (
      incomingRank > existingRank ||
      (incomingRank === existingRank && record.createdAt > existing.createdAt)
    ) {
      byResource.set(record.resourceId, record);
    }
  }

  const authoritative = Array.from(byResource.values());
  return {
    authoritative,
    ignoredCount: records.length - authoritative.length,
  };
}

export function aggregateImpactRecords(records: readonly ImpactRecord[]): ImpactSummary {
  const { authoritative, ignoredCount } = deduplicateImpactRecords(records);

  const countsByOutcome: Record<RecoveryOutcomeType, number> = {
    REUSED: 0,
    REPAIRED: 0,
    REFURBISHED: 0,
    RECYCLED: 0,
  };

  let verifiedOutcomeCount = 0;
  let attestedOutcomeCount = 0;
  let recordedOutcomeCount = 0;
  let totalEstimatedWeightGrams = 0;
  let totalMeasuredWeightGrams = 0;
  let totalVerifiedWeightGrams = 0;
  let pendingReviewCount = 0;
  let correctionRequestedCount = 0;
  let rejectedRecordCount = 0;
  const economicValueByCurrencyMinor: Record<string, number> = {};

  for (const r of authoritative) {
    if (r.reviewStatus === 'REJECTED') {
      rejectedRecordCount += 1;
      continue;
    }
    if (r.reviewStatus === 'CORRECTION_REQUESTED') {
      correctionRequestedCount += 1;
    } else if (!r.reviewStatus || r.reviewStatus === 'PENDING_REVIEW') {
      if (r.verificationLevel !== 'INDEPENDENTLY_VERIFIED') {
        pendingReviewCount += 1;
      }
    }

    countsByOutcome[r.outcomeType] += 1;

    if (r.verificationLevel === 'INDEPENDENTLY_VERIFIED') {
      verifiedOutcomeCount += 1;
      totalVerifiedWeightGrams += r.verifiedWeightGrams ?? r.measuredWeightGrams ?? 0;
    } else if (r.verificationLevel === 'ATTESTED') {
      attestedOutcomeCount += 1;
    } else {
      recordedOutcomeCount += 1;
    }

    totalEstimatedWeightGrams += r.estimatedWeightGrams ?? 0;
    totalMeasuredWeightGrams += r.measuredWeightGrams ?? 0;

    const code = r.currencyCode.toUpperCase();
    economicValueByCurrencyMinor[code] =
      (economicValueByCurrencyMinor[code] ?? 0) + r.economicValueMinor;
  }

  const countedOutcomes = authoritative.length - rejectedRecordCount;
  return {
    methodologyVersion: IMPACT_METHODOLOGY_VERSION,
    totalDocumentedOutcomes: countedOutcomes,
    verifiedOutcomeCount,
    attestedOutcomeCount,
    recordedOutcomeCount,
    countsByOutcome,
    totalEstimatedWeightGrams,
    totalMeasuredWeightGrams,
    totalVerifiedWeightGrams,
    economicValueByCurrencyMinor,
    deduplicatedRecordCount: countedOutcomes,
    duplicateRecordsIgnored: ignoredCount,
    pendingReviewCount,
    correctionRequestedCount,
    rejectedRecordCount,
  };
}

export function gramsToKilograms(grams: number): string {
  return (grams / 1000).toFixed(2);
}
