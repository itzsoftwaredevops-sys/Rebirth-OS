import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import type {
  AccountStatus,
  DigitalRebirthPassport,
  MarketplaceListing,
  MarketplaceTransaction,
  MarketplaceTransactionStatus,
  Organisation,
  RecoveryPartnerProfile,
  UserProfile,
  VerificationStatus,
} from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import { recordAuditLog } from './auditService';

export async function adminListUsers(maxItems = 50): Promise<UserProfile[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => d.data() as UserProfile);
}

export async function adminSetUserStatus(
  targetUid: string,
  status: AccountStatus,
  actorUid: string,
): Promise<void> {
  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'users', targetUid), {
    status,
    updatedAt: new Date().toISOString(),
  });
  await recordAuditLog({
    actorUid,
    organisationId: null,
    action: status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_STATUS_UPDATED',
    targetCollection: 'users',
    targetId: targetUid,
    metadata: { status },
  });
}

export async function adminListOrganisations(maxItems = 50): Promise<Organisation[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'organisations'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Organisation, 'id'>) }));
}

export async function adminSetOrganisationVerification(
  orgId: string,
  verificationStatus: VerificationStatus,
  actorUid: string,
): Promise<void> {
  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'organisations', orgId), {
    verificationStatus,
    updatedAt: new Date().toISOString(),
  });
  await recordAuditLog({
    actorUid,
    organisationId: orgId,
    action: 'ORGANISATION_VERIFICATION_UPDATED',
    targetCollection: 'organisations',
    targetId: orgId,
    metadata: { verificationStatus },
  });
}

export async function adminListPartners(maxItems = 50): Promise<RecoveryPartnerProfile[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'partners'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<RecoveryPartnerProfile, 'id'>),
  }));
}

export async function adminSetPartnerVerification(
  partnerId: string,
  organisationId: string,
  verificationStatus: VerificationStatus,
  actorUid: string,
): Promise<void> {
  const { db } = getFirebaseServices();
  const oneYearLater = new Date();
  oneYearLater.setUTCFullYear(oneYearLater.getUTCFullYear() + 1);

  await updateDoc(doc(db, 'partners', partnerId), {
    verificationStatus,
    verificationExpiresAt: verificationStatus === 'VERIFIED' ? oneYearLater.toISOString() : null,
    updatedAt: new Date().toISOString(),
  });
  await recordAuditLog({
    actorUid,
    organisationId,
    action: 'PARTNER_VERIFICATION_UPDATED',
    targetCollection: 'partners',
    targetId: partnerId,
    metadata: { verificationStatus },
  });
}

export async function adminListPassports(maxItems = 50): Promise<DigitalRebirthPassport[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'passports'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<DigitalRebirthPassport, 'id'>),
  }));
}

export async function adminVerifyPassportIndependently(
  passportId: string,
  organisationId: string | null,
  actorUid: string,
): Promise<void> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const passportRef = doc(db, 'passports', passportId);
  const passportSnap = await getDoc(passportRef);

  await updateDoc(passportRef, {
    verificationLevel: 'INDEPENDENTLY_VERIFIED',
    updatedAt: now,
  });

  if (passportSnap.exists()) {
    const passportData = passportSnap.data() as Omit<DigitalRebirthPassport, 'id'>;
    if (passportData.publicVisibility === 'PUBLIC') {
      await updateDoc(doc(db, 'publicPassports', passportData.passportNumber), {
        verificationLevel: 'INDEPENDENTLY_VERIFIED',
        updatedAt: now,
      }).catch(() => undefined);
    }
  }

  await recordAuditLog({
    actorUid,
    organisationId,
    action: 'PASSPORT_INDEPENDENTLY_VERIFIED',
    targetCollection: 'passports',
    targetId: passportId,
    metadata: { verificationLevel: 'INDEPENDENTLY_VERIFIED' },
  });
}

export async function adminListListings(maxItems = 50): Promise<MarketplaceListing[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'listings'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceListing, 'id'>) }));
}

export async function adminModerateListing(
  listingId: string,
  organisationId: string | null,
  status: MarketplaceTransactionStatus,
  actorUid: string,
): Promise<void> {
  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'listings', listingId), {
    status,
    updatedAt: new Date().toISOString(),
  });
  await recordAuditLog({
    actorUid,
    organisationId,
    action: 'LISTING_MODERATED',
    targetCollection: 'listings',
    targetId: listingId,
    metadata: { status },
  });
}

export async function adminListTransactions(maxItems = 50): Promise<MarketplaceTransaction[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<MarketplaceTransaction, 'id'>),
  }));
}
