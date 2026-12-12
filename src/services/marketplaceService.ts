import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { canTransitionTransactionStatus } from '@/domain/lifecycle';
import type {
  MarketplaceListing,
  MarketplaceTransaction,
  MarketplaceTransactionStatus,
} from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import type { MarketplaceListingInput } from '@/validation/schemas';
import { recordAuditLog } from './auditService';

export async function createMarketplaceListing(options: {
  sellerUid: string;
  organisationId: string | null;
  resourceId?: string | null;
  passportId?: string | null;
  publishImmediately: boolean;
  input: MarketplaceListingInput;
}): Promise<MarketplaceListing> {
  if ((options.input.condition as string) === 'HAZARDOUS_DAMAGED') {
    throw new Error(
      'Hazardous-damaged assets cannot be listed on the public Circular Marketplace; route directly to a licensed hazardous recovery partner.',
    );
  }
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const status: MarketplaceTransactionStatus = options.publishImmediately ? 'PUBLISHED' : 'DRAFT';

  const payload: Omit<MarketplaceListing, 'id'> = {
    resourceId: options.resourceId ?? null,
    passportId: options.passportId ?? null,
    sellerUid: options.sellerUid,
    organisationId: options.organisationId,
    listingType: options.input.listingType,
    categoryId: options.input.categoryId,
    title: options.input.title,
    description: options.input.description,
    condition: options.input.condition,
    askingPriceMinor: options.input.askingPriceMinor,
    currencyCode: options.input.currencyCode.toUpperCase(),
    countryCode: options.input.countryCode.toUpperCase(),
    region: options.input.region,
    status,
    publishedAt: options.publishImmediately ? now : null,
    expiresAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const ref = await addDoc(collection(db, 'listings'), payload);

  await recordAuditLog({
    actorUid: options.sellerUid,
    organisationId: options.organisationId,
    action: options.publishImmediately ? 'LISTING_PUBLISHED' : 'LISTING_CREATED_DRAFT',
    targetCollection: 'listings',
    targetId: ref.id,
    metadata: { title: payload.title, currencyCode: payload.currencyCode },
  });

  return { id: ref.id, ...payload };
}

export async function listPublishedListings(pageSize = 30): Promise<MarketplaceListing[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(
      collection(db, 'listings'),
      where('status', '==', 'PUBLISHED'),
      orderBy('publishedAt', 'desc'),
      limit(pageSize),
    ),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceListing, 'id'>) }));
}

export async function createTransactionEnquiry(options: {
  listing: MarketplaceListing;
  buyerUid: string;
  offerAmountMinor: number;
  notes: string;
}): Promise<MarketplaceTransaction> {
  if (options.buyerUid === options.listing.sellerUid) {
    throw new Error('You cannot submit a buyer enquiry on your own listing.');
  }

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();

  const payload: Omit<MarketplaceTransaction, 'id'> = {
    listingId: options.listing.id,
    resourceId: options.listing.resourceId,
    buyerUid: options.buyerUid,
    sellerUid: options.listing.sellerUid,
    organisationId: options.listing.organisationId,
    transactionStatus: 'IN_NEGOTIATION',
    agreedAmountMinor: options.offerAmountMinor,
    currencyCode: options.listing.currencyCode,
    notes: options.notes.trim(),
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };

  const ref = await addDoc(collection(db, 'transactions'), payload);

  // Scope buyer's audit entry to actorUid (organisationId: null) so buyers are not writing to seller's org audit log
  await recordAuditLog({
    actorUid: options.buyerUid,
    organisationId: null,
    action: 'TRANSACTION_ENQUIRY_CREATED',
    targetCollection: 'transactions',
    targetId: ref.id,
    metadata: { listingId: options.listing.id, agreedAmountMinor: options.offerAmountMinor },
  });

  return { id: ref.id, ...payload };
}

export async function listTransactions(options: {
  uid: string;
  organisationId: string | null;
}): Promise<MarketplaceTransaction[]> {
  const { db } = getFirebaseServices();

  if (options.organisationId) {
    const snap = await getDocs(
      query(
        collection(db, 'transactions'),
        where('organisationId', '==', options.organisationId),
        orderBy('createdAt', 'desc'),
        limit(30),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceTransaction, 'id'>) }));
  }

  const [buyerSnap, sellerSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, 'transactions'),
        where('buyerUid', '==', options.uid),
        orderBy('createdAt', 'desc'),
        limit(30),
      ),
    ),
    getDocs(
      query(
        collection(db, 'transactions'),
        where('sellerUid', '==', options.uid),
        orderBy('createdAt', 'desc'),
        limit(30),
      ),
    ),
  ]);

  const byId = new Map<string, MarketplaceTransaction>();
  for (const d of [...buyerSnap.docs, ...sellerSnap.docs]) {
    byId.set(d.id, { id: d.id, ...(d.data() as Omit<MarketplaceTransaction, 'id'>) });
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function transitionTransaction(options: {
  transaction: MarketplaceTransaction;
  nextStatus: MarketplaceTransactionStatus;
  actorUid: string;
}): Promise<void> {
  if (!canTransitionTransactionStatus(options.transaction.transactionStatus, options.nextStatus)) {
    throw new Error(
      `Invalid transaction transition from ${options.transaction.transactionStatus} to ${options.nextStatus}.`,
    );
  }

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'transactions', options.transaction.id), {
    transactionStatus: options.nextStatus,
    updatedAt: now,
    completedAt: options.nextStatus === 'COMPLETED' ? now : options.transaction.completedAt,
  });

  await recordAuditLog({
    actorUid: options.actorUid,
    organisationId: options.transaction.organisationId,
    action:
      options.nextStatus === 'COMPLETED' ? 'TRANSACTION_COMPLETED' : 'TRANSACTION_STATUS_UPDATED',
    targetCollection: 'transactions',
    targetId: options.transaction.id,
    metadata: { from: options.transaction.transactionStatus, to: options.nextStatus },
  });
}

export async function reportDispute(options: {
  reporterUid: string;
  organisationId: string | null;
  transactionId: string;
  reason: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  await addDoc(collection(db, 'disputes'), {
    reporterUid: options.reporterUid,
    organisationId: options.organisationId,
    transactionId: options.transactionId,
    reason: options.reason.trim(),
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  });
}
