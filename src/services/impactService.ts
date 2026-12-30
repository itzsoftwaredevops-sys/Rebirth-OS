import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { IMPACT_METHODOLOGY_VERSION, isValidCanonicalResourceId } from '@/domain/impact';
import type { ImpactRecord, RecoveryOutcomeType, VerificationLevel } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import { recordAuditLog } from './auditService';

export interface CreateImpactRecordInput {
  resourceId: string;
  passportId: string;
  actorUid: string;
  organisationId: string | null;
  outcomeType: RecoveryOutcomeType;
  estimatedWeightGrams: number | null;
  measuredWeightGrams: number | null;
  economicValueMinor: number;
  currencyCode: string;
  evidenceReference: string | null;
  verificationLevel: Exclude<VerificationLevel, 'INDEPENDENTLY_VERIFIED'>;
}

export async function createImpactRecord(input: CreateImpactRecordInput): Promise<ImpactRecord> {
  if (!isValidCanonicalResourceId(input.resourceId) || !input.passportId.trim()) {
    throw new Error('A valid resource and Digital Rebirth Passport identifier are required.');
  }
  if (
    input.estimatedWeightGrams !== null &&
    (!Number.isInteger(input.estimatedWeightGrams) || input.estimatedWeightGrams <= 0)
  ) {
    throw new Error('Estimated weight must be a positive whole number in grams when provided.');
  }
  if (
    input.measuredWeightGrams !== null &&
    (!Number.isInteger(input.measuredWeightGrams) || input.measuredWeightGrams <= 0)
  ) {
    throw new Error('Measured weight must be a positive whole number in grams when provided.');
  }
  if (!Number.isInteger(input.economicValueMinor) || input.economicValueMinor < 0) {
    throw new Error('Documented economic value cannot be negative.');
  }

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();

  const payload: Omit<ImpactRecord, 'id'> = {
    resourceId: input.resourceId,
    passportId: input.passportId,
    actorUid: input.actorUid,
    organisationId: input.organisationId,
    outcomeType: input.outcomeType,
    estimatedWeightGrams: input.estimatedWeightGrams,
    measuredWeightGrams: input.measuredWeightGrams,
    verifiedWeightGrams: null,
    economicValueMinor: input.economicValueMinor,
    currencyCode: input.currencyCode.toUpperCase(),
    evidenceReference: input.evidenceReference?.trim() || null,
    methodologyVersion: IMPACT_METHODOLOGY_VERSION,
    verificationLevel: input.verificationLevel,
    reviewStatus: 'PENDING_REVIEW',
    reviewedByUid: null,
    reviewedAt: null,
    reviewRationale: null,
    reviewHistory: [],
    createdAt: now,
  };

  const ref = await addDoc(collection(db, 'impactRecords'), payload);

  await recordAuditLog({
    actorUid: input.actorUid,
    organisationId: input.organisationId,
    action: 'IMPACT_RECORD_CREATED',
    targetCollection: 'impactRecords',
    targetId: ref.id,
    metadata: {
      resourceId: input.resourceId,
      outcomeType: input.outcomeType,
      verificationLevel: input.verificationLevel,
    },
  });

  return { id: ref.id, ...payload };
}

export async function listImpactRecords(options: {
  actorUid: string;
  organisationId: string | null;
  pageSize?: number;
}): Promise<ImpactRecord[]> {
  const { db } = getFirebaseServices();
  const maxItems = options.pageSize ?? 50;

  const q = options.organisationId
    ? query(
        collection(db, 'impactRecords'),
        where('organisationId', '==', options.organisationId),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      )
    : query(
        collection(db, 'impactRecords'),
        where('actorUid', '==', options.actorUid),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ImpactRecord, 'id'>) }));
}
