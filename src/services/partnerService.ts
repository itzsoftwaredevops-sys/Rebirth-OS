import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { canTransitionPartnerStatus, normalizePartnerVerificationStatus } from '@/domain/lifecycle';
import { isPartnerVerificationValid } from '@/domain/matching';
import type { PartnerVerificationStatus, RecoveryPartnerProfile } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import { buildAuditLogPayload, recordAuditLog } from './auditService';

export async function listVerifiedPartners(): Promise<RecoveryPartnerProfile[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(
      collection(db, 'partners'),
      where('verificationStatus', '==', 'VERIFIED'),
      limit(50),
    ),
  );
  const now = new Date();
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<RecoveryPartnerProfile, 'id'>),
    }))
    .filter((partner) => isPartnerVerificationValid(partner, now));
}

export async function listOrgPartnerApplications(
  organisationId: string,
): Promise<RecoveryPartnerProfile[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'partners'), where('organisationId', '==', organisationId), limit(10)),
  );
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<RecoveryPartnerProfile, 'id'>),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function submitPartnerApplication(options: {
  actorUid: string;
  organisationId: string;
  organisationName: string;
  partnerType: RecoveryPartnerProfile['partnerType'];
  capabilities: string[];
  handlesHazardous: boolean;
  serviceRegions: string[];
  countryCode: string;
  permitReference: string | null;
  initialStatus?: 'DRAFT' | 'SUBMITTED';
}): Promise<RecoveryPartnerProfile> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const status: 'DRAFT' | 'SUBMITTED' = options.initialStatus ?? 'SUBMITTED';

  const payload: Omit<RecoveryPartnerProfile, 'id'> = {
    organisationId: options.organisationId,
    organisationName: options.organisationName,
    partnerType: options.partnerType,
    capabilities: options.capabilities,
    handlesHazardous: options.handlesHazardous,
    serviceRegions: options.serviceRegions,
    countryCode: options.countryCode.toUpperCase(),
    verificationStatus: status,
    verificationExpiresAt: null,
    permitReference: options.permitReference,
    submittedByUid: options.actorUid,
    statusReason: null,
    lastReviewedByUid: null,
    lastReviewedAt: null,
    verificationHistory: [
      {
        fromStatus: 'DRAFT',
        toStatus: status,
        actorUid: options.actorUid,
        reason:
          status === 'DRAFT'
            ? 'Partner onboarding draft saved by organisation administrator.'
            : 'Partner verification application submitted for platform administrator review.',
        decidedAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  const ref = await addDoc(collection(db, 'partners'), payload);

  await recordAuditLog({
    actorUid: options.actorUid,
    organisationId: options.organisationId,
    action: status === 'DRAFT' ? 'PARTNER_APPLICATION_DRAFT_SAVED' : 'PARTNER_APPLICATION_SUBMITTED',
    targetCollection: 'partners',
    targetId: ref.id,
    metadata: {
      partnerType: options.partnerType,
      handlesHazardous: options.handlesHazardous,
      verificationStatus: status,
    },
  });

  return { id: ref.id, ...payload };
}

export async function updateOrgPartnerApplication(options: {
  partner: RecoveryPartnerProfile;
  actorUid: string;
  partnerType: RecoveryPartnerProfile['partnerType'];
  capabilities: string[];
  handlesHazardous: boolean;
  serviceRegions: string[];
  permitReference: string | null;
  nextStatus: 'DRAFT' | 'SUBMITTED';
}): Promise<void> {
  const current = normalizePartnerVerificationStatus(options.partner.verificationStatus);
  if (
    options.nextStatus !== current &&
    !canTransitionPartnerStatus(current, options.nextStatus as PartnerVerificationStatus)
  ) {
    throw new Error(
      `Invalid organisation partner transition from ${current} to ${options.nextStatus}.`,
    );
  }
  if (!['DRAFT', 'REJECTED', 'EXPIRED'].includes(current)) {
    throw new Error(
      `Partner application in ${current} status cannot be modified by the submitting organisation.`,
    );
  }

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const history = [
    ...(options.partner.verificationHistory ?? []),
    {
      fromStatus: current,
      toStatus: options.nextStatus,
      actorUid: options.actorUid,
      reason:
        options.nextStatus === 'SUBMITTED'
          ? 'Partner dossier updated and submitted for administrator review.'
          : 'Partner onboarding draft updated.',
      decidedAt: now,
    },
  ];

  const batch = writeBatch(db);
  batch.update(doc(db, 'partners', options.partner.id), {
    partnerType: options.partnerType,
    capabilities: options.capabilities,
    handlesHazardous: options.handlesHazardous,
    serviceRegions: options.serviceRegions,
    permitReference: options.permitReference,
    verificationStatus: options.nextStatus,
    submittedByUid: options.actorUid,
    statusReason: null,
    verificationHistory: history,
    updatedAt: now,
  });
  batch.set(
    doc(collection(db, 'auditLogs')),
    buildAuditLogPayload(
      {
        actorUid: options.actorUid,
        organisationId: options.partner.organisationId,
        action:
          options.nextStatus === 'SUBMITTED'
            ? 'PARTNER_APPLICATION_SUBMITTED'
            : 'PARTNER_APPLICATION_DRAFT_SAVED',
        targetCollection: 'partners',
        targetId: options.partner.id,
        metadata: { from: current, to: options.nextStatus },
      },
      now,
    ),
  );
  await batch.commit();
}
