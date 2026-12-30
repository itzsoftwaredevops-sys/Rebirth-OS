import type { ImpactRecord, RecoveryOutcomeType, VerificationLevel } from './types';

export const IMPACT_METHODOLOGY_VERSION = '1.0.0';

const CANONICAL_RESOURCE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

/**
 * Strict validator for canonical Firestore resource identifiers (`RT_DOM_3`).
 * Rejects missing, empty, whitespace-only, untrimmed (leading/trailing whitespace),
 * path-traversal (`/` or `..`), and non-string values so two different inputs
 * can never silently collide during trimming.
 */
export function isValidCanonicalResourceId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length === 0 || value !== value.trim()) return false;
  if (value.includes('/') || value.includes('..')) return false;
  return CANONICAL_RESOURCE_ID_PATTERN.test(value);
}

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
  netCountsByOutcome: Record<RecoveryOutcomeType, number>;
  totalEstimatedWeightGrams: number;
  totalMeasuredWeightGrams: number;
  totalVerifiedWeightGrams: number;
  economicValueByCurrencyMinor: Record<string, number>;
  netEconomicValueByCurrencyMinor: Record<string, number>;
  deduplicatedRecordCount: number;
  duplicateRecordsIgnored: number;
  pendingReviewCount: number;
  correctionRequestedCount: number;
  rejectedRecordCount: number;
  malformedRecordCount: number;
  approvedOutcomeCount: number;
}

/**
 * Shared authoritative eligibility predicate for Net Verified / Approved impact reporting & CSVs.
 * Excludes REJECTED, PENDING_REVIEW, and CORRECTION_REQUESTED records, requires documentary evidence
 * (>= 3 chars), and requires positive verified or measured weight (> 0 g).
 */
export function isNetEligibleImpactRecord(record: ImpactRecord): boolean {
  if (!isValidCanonicalResourceId(record.resourceId)) {
    return false;
  }
  if (
    record.reviewStatus === 'REJECTED' ||
    record.reviewStatus === 'PENDING_REVIEW' ||
    record.reviewStatus === 'CORRECTION_REQUESTED'
  ) {
    return false;
  }
  const isApproved =
    record.reviewStatus === 'APPROVED' ||
    (!record.reviewStatus && record.verificationLevel === 'INDEPENDENTLY_VERIFIED');
  const hasEvidence = (record.evidenceReference?.trim().length ?? 0) >= 3;
  const effectiveWeight = record.verifiedWeightGrams ?? record.measuredWeightGrams ?? 0;
  return isApproved && hasEvidence && Number.isFinite(effectiveWeight) && effectiveWeight > 0;
}

function compareImpactPriority(incoming: ImpactRecord, existing: ImpactRecord): boolean {
  const incomingEligible = isNetEligibleImpactRecord(incoming) ? 1 : 0;
  const existingEligible = isNetEligibleImpactRecord(existing) ? 1 : 0;
  if (incomingEligible !== existingEligible) {
    return incomingEligible > existingEligible;
  }

  const incomingRank = VERIFICATION_RANK[incoming.verificationLevel];
  const existingRank = VERIFICATION_RANK[existing.verificationLevel];
  if (incomingRank !== existingRank) {
    return incomingRank > existingRank;
  }

  if (incoming.createdAt !== existing.createdAt) {
    return incoming.createdAt > existing.createdAt;
  }
  return incoming.id > existing.id;
}

/**
 * Deduplicates impact records by resourceId so the same asset is never double-counted
 * across organisations or lifecycle events. Always prioritizes Net-eligible approved records
 * over unapproved drafts (`DOM-P8`), then highest verification tier, then most recent timestamp.
 */
export function deduplicateImpactRecords(records: readonly ImpactRecord[]): {
  authoritative: ImpactRecord[];
  ignoredCount: number;
} {
  const byResource = new Map<string, ImpactRecord>();

  for (const record of records) {
    if (!isValidCanonicalResourceId(record.resourceId)) {
      continue;
    }
    const existing = byResource.get(record.resourceId);
    if (!existing || compareImpactPriority(record, existing)) {
      byResource.set(record.resourceId, record);
    }
  }

  const authoritative = Array.from(byResource.values()).sort((a, b) =>
    a.resourceId.localeCompare(b.resourceId),
  );
  return {
    authoritative,
    ignoredCount: records.length - authoritative.length,
  };
}

/**
 * Canonical selector for Net Verified impact metrics and Net CSV exports (`E-1`, `DOM-P8`).
 * Filters by `isNetEligibleImpactRecord()` BEFORE deduplication so newer pending/rejected
 * submissions can never suppress an older eligible approved outcome.
 */
export function selectNetEligibleImpactRecords(records: readonly ImpactRecord[]): ImpactRecord[] {
  const eligible = records.filter(isNetEligibleImpactRecord);
  return deduplicateImpactRecords(eligible).authoritative;
}

export function selectNetExportImpactRecords(records: readonly ImpactRecord[]): ImpactRecord[] {
  return selectNetEligibleImpactRecords(records);
}

export function aggregateImpactRecords(records: readonly ImpactRecord[]): ImpactSummary {
  const nonRejected: ImpactRecord[] = [];
  let rejectedRecordCount = 0;
  let malformedRecordCount = 0;

  for (const r of records) {
    if (!isValidCanonicalResourceId(r.resourceId)) {
      malformedRecordCount += 1;
      continue;
    }
    if (r.reviewStatus === 'REJECTED') {
      rejectedRecordCount += 1;
    } else {
      nonRejected.push(r);
    }
  }

  // Deduplicate ONLY non-rejected records with eligibility-first priority (E-1, DOM-P8)
  const { authoritative, ignoredCount } = deduplicateImpactRecords(nonRejected);
  const netEligible = selectNetEligibleImpactRecords(records);

  const countsByOutcome: Record<RecoveryOutcomeType, number> = {
    REUSED: 0,
    REPAIRED: 0,
    REFURBISHED: 0,
    RECYCLED: 0,
  };
  const netCountsByOutcome: Record<RecoveryOutcomeType, number> = {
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
  let pendingReviewCount = 0;
  let correctionRequestedCount = 0;
  const economicValueByCurrencyMinor: Record<string, number> = {};
  const netEconomicValueByCurrencyMinor: Record<string, number> = {};

  for (const r of authoritative) {
    if (r.reviewStatus === 'CORRECTION_REQUESTED') {
      correctionRequestedCount += 1;
    } else if (
      r.reviewStatus === 'PENDING_REVIEW' ||
      (!r.reviewStatus && r.verificationLevel !== 'INDEPENDENTLY_VERIFIED')
    ) {
      pendingReviewCount += 1;
    }

    countsByOutcome[r.outcomeType] += 1;

    if (r.verificationLevel === 'INDEPENDENTLY_VERIFIED') {
      verifiedOutcomeCount += 1;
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

  let totalVerifiedWeightGrams = 0;
  for (const r of netEligible) {
    netCountsByOutcome[r.outcomeType] += 1;
    totalVerifiedWeightGrams += r.verifiedWeightGrams ?? r.measuredWeightGrams ?? 0;
    const code = r.currencyCode.toUpperCase();
    netEconomicValueByCurrencyMinor[code] =
      (netEconomicValueByCurrencyMinor[code] ?? 0) + r.economicValueMinor;
  }

  const countedOutcomes = authoritative.length;
  return {
    methodologyVersion: IMPACT_METHODOLOGY_VERSION,
    totalDocumentedOutcomes: countedOutcomes,
    verifiedOutcomeCount,
    attestedOutcomeCount,
    recordedOutcomeCount,
    countsByOutcome,
    netCountsByOutcome,
    totalEstimatedWeightGrams,
    totalMeasuredWeightGrams,
    totalVerifiedWeightGrams,
    economicValueByCurrencyMinor,
    netEconomicValueByCurrencyMinor,
    deduplicatedRecordCount: countedOutcomes,
    duplicateRecordsIgnored: ignoredCount,
    pendingReviewCount,
    correctionRequestedCount,
    rejectedRecordCount,
    malformedRecordCount,
    approvedOutcomeCount: netEligible.length,
  };
}

export function gramsToKilograms(grams: number): string {
  return (grams / 1000).toFixed(2);
}
