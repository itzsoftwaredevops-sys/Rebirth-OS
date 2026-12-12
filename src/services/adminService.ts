import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  canTransitionPartnerStatus,
  normalizePartnerVerificationStatus,
} from '@/domain/lifecycle';
import type {
  AccountStatus,
  DigitalRebirthPassport,
  DisputeRecord,
  DisputeStatus,
  ImpactRecord,
  ImpactReviewDecision,
  MarketplaceListing,
  MarketplaceTransaction,
  MarketplaceTransactionStatus,
  Organisation,
  PartnerVerificationStatus,
  RecoveryPartnerProfile,
  SupportTicket,
  SupportTicketStatus,
  UserProfile,
  VerificationStatus,
} from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import { buildAuditLogPayload, recordAuditLog } from './auditService';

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
  const snap = await getDoc(doc(db, 'partners', partnerId));
  if (!snap.exists()) {
    throw new Error('Recovery partner record not found.');
  }
  const partner = { id: snap.id, ...(snap.data() as Omit<RecoveryPartnerProfile, 'id'>) };
  const targetStatus: PartnerVerificationStatus =
    verificationStatus === 'PENDING' ? 'SUBMITTED' : verificationStatus;

  await adminTransitionPartnerStatus({
    partner: { ...partner, organisationId },
    nextStatus: targetStatus,
    actorUid,
    reason:
      targetStatus === 'REJECTED' || targetStatus === 'SUSPENDED'
        ? `Administrator set partner status to ${targetStatus}.`
        : 'Administrative review action.',
  });
}

export async function adminTransitionPartnerStatus(options: {
  partner: RecoveryPartnerProfile;
  nextStatus: PartnerVerificationStatus;
  actorUid: string;
  reason: string;
}): Promise<void> {
  const current = normalizePartnerVerificationStatus(options.partner.verificationStatus);
  if (!canTransitionPartnerStatus(current, options.nextStatus)) {
    throw new Error(`Invalid partner verification transition from ${current} to ${options.nextStatus}.`);
  }

  const trimmedReason = options.reason.trim();
  if (
    (options.nextStatus === 'REJECTED' || options.nextStatus === 'SUSPENDED') &&
    trimmedReason.length < 5
  ) {
    throw new Error('Provide a clear reason (at least 5 characters) when rejecting or suspending a partner.');
  }
  if (options.nextStatus === 'VERIFIED' && options.partner.submittedByUid === options.actorUid) {
    throw new Error('Administrators cannot approve partner applications they submitted themselves.');
  }

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const oneYearLater = new Date();
  oneYearLater.setUTCFullYear(oneYearLater.getUTCFullYear() + 1);

  const nextExpiry =
    options.nextStatus === 'VERIFIED'
      ? oneYearLater.toISOString()
      : options.nextStatus === 'EXPIRED' || options.nextStatus === 'REJECTED'
        ? null
        : options.partner.verificationExpiresAt;

  const history = [
    ...(options.partner.verificationHistory ?? []),
    {
      fromStatus: current,
      toStatus: options.nextStatus,
      actorUid: options.actorUid,
      reason: trimmedReason || `Transitioned to ${options.nextStatus}.`,
      decidedAt: now,
    },
  ];

  const batch = writeBatch(db);
  batch.update(doc(db, 'partners', options.partner.id), {
    verificationStatus: options.nextStatus,
    verificationExpiresAt: nextExpiry,
    statusReason: trimmedReason || null,
    lastReviewedByUid: options.actorUid,
    lastReviewedAt: now,
    verificationHistory: history,
    updatedAt: now,
  });
  batch.set(
    doc(collection(db, 'auditLogs')),
    buildAuditLogPayload(
      {
        actorUid: options.actorUid,
        organisationId: options.partner.organisationId,
        action: 'PARTNER_VERIFICATION_UPDATED',
        targetCollection: 'partners',
        targetId: options.partner.id,
        metadata: { from: current, to: options.nextStatus, reason: trimmedReason || null },
      },
      now,
    ),
  );
  await batch.commit();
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
  const auditRef = doc(collection(db, 'auditLogs'));

  await runTransaction(db, async (tx) => {
    const passportSnap = await tx.get(passportRef);
    if (!passportSnap.exists()) {
      throw new Error('Digital Rebirth Passport not found.');
    }

    const passportData = passportSnap.data() as Omit<DigitalRebirthPassport, 'id'>;
    const publicRef =
      passportData.publicVisibility === 'PUBLIC'
        ? doc(db, 'publicPassports', passportData.passportNumber)
        : null;
    const publicSnap = publicRef ? await tx.get(publicRef) : null;

    tx.update(passportRef, {
      verificationLevel: 'INDEPENDENTLY_VERIFIED',
      updatedAt: now,
    });

    if (publicRef) {
      if (publicSnap?.exists()) {
        tx.update(publicRef, {
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          updatedAt: now,
        });
      } else {
        tx.set(publicRef, {
          passportId: passportSnap.id,
          passportNumber: passportData.passportNumber,
          resourceTitle: passportData.resourceTitle,
          categoryId: passportData.categoryId,
          manufacturer: passportData.manufacturer,
          model: passportData.model,
          condition: passportData.condition,
          currentStatus: passportData.currentStatus,
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          finalOutcome: passportData.finalOutcome,
          createdAt: passportData.createdAt,
          updatedAt: now,
        });
      }
    }

    tx.set(
      auditRef,
      buildAuditLogPayload(
        {
          actorUid,
          organisationId: organisationId ?? passportData.organisationId,
          action: 'PASSPORT_INDEPENDENTLY_VERIFIED',
          targetCollection: 'passports',
          targetId: passportId,
          metadata: { verificationLevel: 'INDEPENDENTLY_VERIFIED' },
        },
        now,
      ),
    );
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

export async function adminListImpactRecords(maxItems = 50): Promise<ImpactRecord[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'impactRecords'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ImpactRecord, 'id'>) }));
}

export async function adminReviewImpactRecord(options: {
  record: ImpactRecord;
  decision: ImpactReviewDecision;
  reviewerUid: string;
  rationale: string;
  verifiedWeightGrams: number | null;
}): Promise<void> {
  const rationale = options.rationale.trim();
  if (rationale.length < 5) {
    throw new Error('Provide an evidence rationale (at least 5 characters) for the decision.');
  }
  if (options.decision === 'APPROVED' && options.record.actorUid === options.reviewerUid) {
    throw new Error('Administrators cannot approve impact records they submitted themselves.');
  }
  if (
    options.verifiedWeightGrams !== null &&
    (!Number.isInteger(options.verifiedWeightGrams) || options.verifiedWeightGrams <= 0)
  ) {
    throw new Error('Verified mass must be a positive integer in grams when provided.');
  }

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const nextVerificationLevel =
    options.decision === 'APPROVED'
      ? 'INDEPENDENTLY_VERIFIED'
      : options.record.verificationLevel === 'INDEPENDENTLY_VERIFIED'
        ? 'ATTESTED'
        : options.record.verificationLevel;
  const nextVerifiedWeight =
    options.decision === 'APPROVED'
      ? options.verifiedWeightGrams ?? options.record.measuredWeightGrams
      : null;

  const history = [
    ...(options.record.reviewHistory ?? []),
    {
      decision: options.decision,
      reviewerUid: options.reviewerUid,
      rationale,
      verifiedWeightGrams: nextVerifiedWeight,
      reviewedAt: now,
    },
  ];

  const batch = writeBatch(db);
  batch.update(doc(db, 'impactRecords', options.record.id), {
    reviewStatus: options.decision,
    reviewedByUid: options.reviewerUid,
    reviewedAt: now,
    reviewRationale: rationale,
    verificationLevel: nextVerificationLevel,
    verifiedWeightGrams: nextVerifiedWeight,
    reviewHistory: history,
  });
  batch.set(
    doc(collection(db, 'auditLogs')),
    buildAuditLogPayload(
      {
        actorUid: options.reviewerUid,
        organisationId: options.record.organisationId,
        action: 'IMPACT_RECORD_REVIEWED',
        targetCollection: 'impactRecords',
        targetId: options.record.id,
        metadata: {
          decision: options.decision,
          verificationLevel: nextVerificationLevel,
          verifiedWeightGrams: nextVerifiedWeight,
          rationale,
        },
      },
      now,
    ),
  );
  await batch.commit();
}

export interface LegacySupportNotesAuditResult {
  scannedCount: number;
  legacyTicketIds: string[];
  truncated: boolean;
  checkedAt: string;
}

export async function adminAuditLegacySupportNotes(
  maxScan = 250,
): Promise<LegacySupportNotesAuditResult> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(maxScan)),
  );
  const legacyTicketIds = snap.docs
    .filter((d) => Object.prototype.hasOwnProperty.call(d.data(), 'internalNotes'))
    .map((d) => d.id);
  return {
    scannedCount: snap.docs.length,
    legacyTicketIds,
    truncated: snap.docs.length >= maxScan,
    checkedAt: new Date().toISOString(),
  };
}

export async function adminMigrateLegacySupportNotes(
  actorUid: string,
  maxScan = 250,
): Promise<{
  migratedCount: number;
  migratedTicketIds: string[];
  auditedAt: string;
}> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const snap = await getDocs(
    query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(maxScan)),
  );
  const legacyDocs = snap.docs.filter((d) =>
    Object.prototype.hasOwnProperty.call(d.data(), 'internalNotes'),
  );
  if (legacyDocs.length === 0) {
    return {
      migratedCount: 0,
      migratedTicketIds: [],
      auditedAt: now,
    };
  }

  const migratedTicketIds: string[] = [];
  for (let i = 0; i < legacyDocs.length; i += 100) {
    const chunk = legacyDocs.slice(i, i + 100);
    const existingNotes = await Promise.all(
      chunk.map((d) => getDoc(doc(db, 'supportTickets', d.id, 'privateNotes', 'admin'))),
    );
    const batch = writeBatch(db);
    const chunkIds: string[] = [];

    chunk.forEach((d, idx) => {
      const rawNote = d.data().internalNotes;
      const trimmedNote = typeof rawNote === 'string' ? rawNote.trim() : '';
      const noteRef = doc(db, 'supportTickets', d.id, 'privateNotes', 'admin');
      if (!existingNotes[idx]?.exists() && trimmedNote.length > 0) {
        batch.set(noteRef, {
          notes: trimmedNote,
          updatedByUid: actorUid,
          updatedAt: now,
          migratedFromParent: true,
        });
      }
      batch.update(d.ref, {
        internalNotes: deleteField(),
        updatedAt: now,
      });
      chunkIds.push(d.id);
      migratedTicketIds.push(d.id);
    });

    batch.set(
      doc(collection(db, 'auditLogs')),
      buildAuditLogPayload(
        {
          actorUid,
          organisationId: null,
          action: 'SUPPORT_TICKETS_LEGACY_NOTES_MIGRATED',
          targetCollection: 'supportTickets',
          targetId: 'legacy-internal-notes-migration',
          metadata: {
            migratedCount: chunkIds.length,
            migratedTicketIds: chunkIds,
          },
        },
        now,
      ),
    );
    await batch.commit();
  }

  return {
    migratedCount: migratedTicketIds.length,
    migratedTicketIds,
    auditedAt: now,
  };
}

export async function adminListSupportTickets(maxItems = 50): Promise<SupportTicket[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return Promise.all(
    snap.docs.map(async (d) => {
      const data = d.data() as Omit<SupportTicket, 'id'>;
      const hasLegacyParentInternalNotes = Object.prototype.hasOwnProperty.call(
        data,
        'internalNotes',
      );
      const noteSnap = await getDoc(doc(db, 'supportTickets', d.id, 'privateNotes', 'admin'));
      const privateNote = noteSnap.exists()
        ? ((noteSnap.data().notes as string | null) ?? null)
        : (data.internalNotes ?? null);
      return {
        id: d.id,
        ...data,
        internalNotes: privateNote,
        hasLegacyParentInternalNotes,
      };
    }),
  );
}

export async function adminUpdateSupportTicket(options: {
  ticket: SupportTicket;
  status: SupportTicketStatus;
  assignedToUid: string | null;
  internalNotes: string;
  resolutionSummary: string;
  actorUid: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  batch.update(doc(db, 'supportTickets', options.ticket.id), {
    status: options.status,
    assignedToUid: options.assignedToUid?.trim() || null,
    resolutionSummary: options.resolutionSummary.trim() || null,
    internalNotes: deleteField(),
    updatedAt: now,
  });
  batch.set(doc(db, 'supportTickets', options.ticket.id, 'privateNotes', 'admin'), {
    notes: options.internalNotes.trim() || null,
    updatedByUid: options.actorUid,
    updatedAt: now,
  });
  batch.set(
    doc(collection(db, 'auditLogs')),
    buildAuditLogPayload(
      {
        actorUid: options.actorUid,
        organisationId: null,
        action: 'SUPPORT_TICKET_UPDATED',
        targetCollection: 'supportTickets',
        targetId: options.ticket.id,
        metadata: {
          status: options.status,
          assignedToUid: options.assignedToUid?.trim() || null,
        },
      },
      now,
    ),
  );
  await batch.commit();
}

export async function adminListDisputes(maxItems = 50): Promise<DisputeRecord[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'disputes'), orderBy('createdAt', 'desc'), limit(maxItems)),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DisputeRecord, 'id'>) }));
}

export async function adminResolveDispute(options: {
  dispute: DisputeRecord;
  nextStatus: DisputeStatus;
  assignedToUid: string | null;
  resolutionReason: string;
  actorUid: string;
}): Promise<void> {
  const reason = options.resolutionReason.trim();
  if ((options.nextStatus === 'RESOLVED' || options.nextStatus === 'DISMISSED') && reason.length < 5) {
    throw new Error('Provide a resolution rationale (at least 5 characters) to close a dispute.');
  }

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const isTerminal = options.nextStatus === 'RESOLVED' || options.nextStatus === 'DISMISSED';
  const batch = writeBatch(db);
  batch.update(doc(db, 'disputes', options.dispute.id), {
    status: options.nextStatus,
    assignedToUid: options.assignedToUid?.trim() || null,
    resolutionReason: reason || null,
    resolvedByUid: isTerminal ? options.actorUid : null,
    resolvedAt: isTerminal ? now : null,
    updatedAt: now,
  });
  batch.set(
    doc(collection(db, 'auditLogs')),
    buildAuditLogPayload(
      {
        actorUid: options.actorUid,
        organisationId: options.dispute.organisationId,
        action: 'DISPUTE_UPDATED',
        targetCollection: 'disputes',
        targetId: options.dispute.id,
        metadata: {
          status: options.nextStatus,
          transactionId: options.dispute.transactionId,
          resolutionReason: reason || null,
        },
      },
      now,
    ),
  );
  await batch.commit();
}
