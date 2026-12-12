import {
  addDoc,
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { isPartnerVerificationValid } from '@/domain/matching';
import type { RecoveryPartnerProfile } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import { recordAuditLog } from './auditService';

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
}): Promise<RecoveryPartnerProfile> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();

  const payload: Omit<RecoveryPartnerProfile, 'id'> = {
    organisationId: options.organisationId,
    organisationName: options.organisationName,
    partnerType: options.partnerType,
    capabilities: options.capabilities,
    handlesHazardous: options.handlesHazardous,
    serviceRegions: options.serviceRegions,
    countryCode: options.countryCode.toUpperCase(),
    verificationStatus: 'PENDING',
    verificationExpiresAt: null,
    permitReference: options.permitReference,
    createdAt: now,
    updatedAt: now,
  };

  const ref = await addDoc(collection(db, 'partners'), payload);

  await recordAuditLog({
    actorUid: options.actorUid,
    organisationId: options.organisationId,
    action: 'PARTNER_APPLICATION_SUBMITTED',
    targetCollection: 'partners',
    targetId: ref.id,
    metadata: {
      partnerType: options.partnerType,
      handlesHazardous: options.handlesHazardous,
    },
  });

  return { id: ref.id, ...payload };
}
