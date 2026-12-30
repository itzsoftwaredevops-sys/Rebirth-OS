import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  writeBatch,
} from 'firebase/firestore';
import { detectPublicPiiIndicators } from '@/domain/privacy';
import type {
  InterviewStatus,
  OrganisationType,
  StakeholderCategory,
  StakeholderInterview,
} from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import { buildAuditLogPayload } from './auditService';

export interface CreateStakeholderInterviewInput {
  referenceId: string;
  stakeholderCategory: StakeholderCategory;
  organisationType: OrganisationType | null;
  interviewDate: string;
  status: InterviewStatus;
  consentObtained: boolean;
  anonymisedConfirmed: boolean;
  researchThemes: string[];
  keyFindingsSummary: string;
  followUpActions: string;
}

export function assertAnonymisedInterviewText(
  summary: string,
  followUp: string,
  anonymisedConfirmed: boolean,
): void {
  if (!anonymisedConfirmed) {
    throw new Error('Confirm that all identifying names, emails, and phone numbers have been removed.');
  }
  const combinedFlags = [
    ...detectPublicPiiIndicators(summary),
    ...detectPublicPiiIndicators(followUp),
  ];
  if (combinedFlags.length > 0) {
    throw new Error(
      `Interview notes must remain anonymised (detected: ${Array.from(new Set(combinedFlags)).join(', ')}).`,
    );
  }
}

export async function listStakeholderInterviews(maxItems = 50): Promise<StakeholderInterview[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'stakeholderInterviews'), orderBy('interviewDate', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<StakeholderInterview, 'id'>),
  }));
}

export async function createStakeholderInterview(
  input: CreateStakeholderInterviewInput,
  actorUid: string,
): Promise<StakeholderInterview> {
  const referenceId = input.referenceId.trim();
  if (referenceId.length < 3 || referenceId.length > 40) {
    throw new Error('Provide an anonymised interview reference ID (3–40 characters, e.g., INT-DUTSE-001).');
  }
  if (detectPublicPiiIndicators(referenceId).length > 0) {
    throw new Error('Interview reference ID must not contain personal emails, phones, or street details.');
  }

  const keyFindingsSummary = input.keyFindingsSummary.trim();
  if (keyFindingsSummary.length < 10) {
    throw new Error('Provide a concise findings summary (at least 10 characters).');
  }
  const followUpActions = input.followUpActions.trim();
  assertAnonymisedInterviewText(keyFindingsSummary, followUpActions, input.anonymisedConfirmed);

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const ref = doc(collection(db, 'stakeholderInterviews'));
  const payload: Omit<StakeholderInterview, 'id'> = {
    referenceId,
    stakeholderCategory: input.stakeholderCategory,
    organisationType: input.organisationType,
    interviewDate: input.interviewDate,
    status: input.status,
    consentObtained: input.consentObtained,
    anonymisedConfirmed: true,
    researchThemes: input.researchThemes.map((t) => t.trim()).filter(Boolean),
    keyFindingsSummary,
    followUpActions,
    recordedByUid: actorUid,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(ref, payload);
  batch.set(
    doc(collection(db, 'auditLogs')),
    buildAuditLogPayload(
      {
        actorUid,
        organisationId: null,
        action: 'STAKEHOLDER_INTERVIEW_LOGGED',
        targetCollection: 'stakeholderInterviews',
        targetId: ref.id,
        metadata: {
          referenceId,
          stakeholderCategory: input.stakeholderCategory,
          status: input.status,
          consentObtained: input.consentObtained,
        },
      },
      now,
    ),
  );
  await batch.commit();

  return { id: ref.id, ...payload };
}
