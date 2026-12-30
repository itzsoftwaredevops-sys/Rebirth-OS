import {
  collection,
  deleteField,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  canTransitionPartnerStatus,
  normalizePartnerVerificationStatus,
} from '@/domain/lifecycle';
import {
  sanitizePublicHardwareField,
  sanitizePublicResourceTitle,
  UserFacingValidationError,
} from '@/domain/privacy';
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
  const privateEventsSnap = await getDocs(
    query(collection(db, 'passports', passportId, 'events'), limit(100)),
  ).catch(() => null);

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

    let verifiedPublicEventIds: string[] = [];
    if (publicRef && !publicSnap?.exists()) {
      if (!privateEventsSnap || privateEventsSnap.docs.length >= 100) {
        throw new UserFacingValidationError(
          'Cannot recreate missing public passport projection without a complete, bounded event inventory. Complete Stage C timeline reconciliation first.',
        );
      }
      const mirrorChecks = await Promise.all(
        privateEventsSnap.docs.map((d) =>
          tx.get(doc(db, 'publicPassports', passportData.passportNumber, 'events', d.id)),
        ),
      );
      const backedIds: string[] = [];
      for (let i = 0; i < privateEventsSnap.docs.length; i += 1) {
        const privDoc = privateEventsSnap.docs[i]!;
        const pubDoc = mirrorChecks[i];
        if (pubDoc?.exists()) {
          const privHash = (privDoc.data() as { eventHash?: unknown }).eventHash;
          const pubHash = (pubDoc.data() as { eventHash?: unknown }).eventHash;
          if (typeof privHash === 'string' && privHash === pubHash) {
            backedIds.push(privDoc.id);
          }
        }
      }
      if (privateEventsSnap.docs.length > 0 && backedIds.length === 0) {
        throw new UserFacingValidationError(
          'Refusing to create a public passport projection with an empty event index while private custody events exist. Complete Stage C timeline reconciliation first.',
        );
      }
      verifiedPublicEventIds = backedIds;
    }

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
          resourceTitle: sanitizePublicResourceTitle(passportData.resourceTitle),
          categoryId: passportData.categoryId,
          manufacturer: sanitizePublicHardwareField(passportData.manufacturer),
          model: sanitizePublicHardwareField(passportData.model),
          condition: passportData.condition,
          currentStatus: passportData.currentStatus,
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          finalOutcome: passportData.finalOutcome,
          publicEventIds: verifiedPublicEventIds,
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
    throw new UserFacingValidationError(
      'Provide an evidence rationale (at least 5 characters) for the decision.',
    );
  }
  if (options.decision === 'APPROVED' && options.record.actorUid === options.reviewerUid) {
    throw new UserFacingValidationError(
      'Administrators cannot approve impact records they submitted themselves.',
    );
  }
  if (
    options.verifiedWeightGrams !== null &&
    (!Number.isInteger(options.verifiedWeightGrams) || options.verifiedWeightGrams <= 0)
  ) {
    throw new UserFacingValidationError(
      'Verified mass must be a positive integer in grams when provided.',
    );
  }

  const { db } = getFirebaseServices();
  const recordRef = doc(db, 'impactRecords', options.record.id);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(recordRef);
    const liveData = snap.exists()
      ? ({ id: snap.id, ...(snap.data() as Omit<ImpactRecord, 'id'>) } as ImpactRecord)
      : options.record;

    if (options.decision === 'APPROVED' && liveData.actorUid === options.reviewerUid) {
      throw new UserFacingValidationError(
        'Administrators cannot approve impact records they submitted themselves.',
      );
    }

    const nextVerifiedWeight =
      options.decision === 'APPROVED'
        ? options.verifiedWeightGrams ?? liveData.measuredWeightGrams
        : null;

    if (options.decision === 'APPROVED') {
      const trimmedEvidence = liveData.evidenceReference?.trim() ?? '';
      if (trimmedEvidence.length < 3) {
        throw new UserFacingValidationError(
          'Cannot approve an impact record without a valid documentary evidence reference (at least 3 characters). Request correction instead.',
        );
      }
      if (
        nextVerifiedWeight === null ||
        !Number.isInteger(nextVerifiedWeight) ||
        nextVerifiedWeight <= 0
      ) {
        throw new UserFacingValidationError(
          'Cannot approve an impact record without a positive verified or measured mass in grams.',
        );
      }
    }

    const nowDate = new Date();
    const nowIso = nowDate.toISOString();
    const reviewEventRef = doc(collection(db, 'impactRecords', options.record.id, 'reviewEvents'));
    const nextVerificationLevel =
      options.decision === 'APPROVED'
        ? 'INDEPENDENTLY_VERIFIED'
        : liveData.verificationLevel === 'INDEPENDENTLY_VERIFIED'
          ? 'ATTESTED'
          : liveData.verificationLevel;

    // Preserve exact raw reviewHistory prefix entries from live snapshot so List.concat() holds
    const priorHistory = Array.isArray(liveData.reviewHistory) ? liveData.reviewHistory : [];
    const history = [
      ...priorHistory,
      {
        reviewEventId: reviewEventRef.id,
        decision: options.decision,
        reviewerUid: options.reviewerUid,
        rationale,
        verifiedWeightGrams: nextVerifiedWeight,
      },
    ];

    tx.set(reviewEventRef, {
      reviewEventId: reviewEventRef.id,
      impactRecordId: options.record.id,
      decision: options.decision,
      reviewerUid: options.reviewerUid,
      rationale,
      verifiedWeightGrams: nextVerifiedWeight,
      reviewedAt: serverTimestamp(),
    });
    tx.update(recordRef, {
      reviewStatus: options.decision,
      latestReviewEventId: reviewEventRef.id,
      reviewedByUid: options.reviewerUid,
      reviewedAt: serverTimestamp(),
      reviewRationale: rationale,
      verificationLevel: nextVerificationLevel,
      verifiedWeightGrams: nextVerifiedWeight,
      reviewHistory: history,
    });
    tx.set(
      doc(collection(db, 'auditLogs')),
      buildAuditLogPayload(
        {
          actorUid: options.reviewerUid,
          organisationId: liveData.organisationId,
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
        nowIso,
      ),
    );
  });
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

export interface CohortMetricsSummary {
  totalUsers: number | null;
  totalOrganisations: number | null;
  verifiedOrganisations: number | null;
  totalPartners: number | null;
  verifiedPartners: number | null;
  expiredVerifiedPartners: number | null;
  totalResources: number | null;
  unrecoverableResources: number | null;
  totalAssessments: number | null;
  distinctAssessedResources: number | null;
  assessmentsSampleCapped: boolean;
  totalPassports: number | null;
  independentlyVerifiedPassports: number | null;
  disputedPassports: number | null;
  totalImpactRecords: number | null;
  approvedImpactRecords: number | null;
  distinctApprovedOutcomes: number | null;
  approvedOutcomesSampleCapped: boolean;
  attestedImpactRecords: number | null;
  independentlyVerifiedImpactRecords: number | null;
  pendingImpactRecords: number | null;
  rejectedImpactRecords: number | null;
  openDisputes: number | null;
  completedInterviews: number | null;
  unavailableFields: string[];
  permissionDenied: boolean;
  errorMessage: string | null;
  computedAt: string;
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code ?? '').toLowerCase();
  const message = String((err as { message?: unknown }).message ?? '').toLowerCase();
  return (
    code.includes('permission-denied') ||
    code.includes('permission_denied') ||
    code.includes('unauthenticated') ||
    message.includes('permission-denied') ||
    message.includes('permission denied') ||
    message.includes('insufficient permissions')
  );
}

interface MetricProbeTracker {
  unavailableFields: string[];
  permissionDenied: boolean;
}

async function safeCount(
  label: string,
  q: ReturnType<typeof query> | ReturnType<typeof collection>,
  tracker: MetricProbeTracker,
): Promise<number | null> {
  try {
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch (err) {
    tracker.unavailableFields.push(label);
    if (isPermissionDeniedError(err)) {
      tracker.permissionDenied = true;
    }
    return null;
  }
}

async function safeDistinctResourceCount(
  label: string,
  q: ReturnType<typeof query>,
  tracker: MetricProbeTracker,
  cap = 500,
): Promise<{ count: number | null; capped: boolean }> {
  try {
    const snap = await getDocs(q);
    const ids = new Set<string>();
    snap.docs.forEach((d) => {
      const resourceId = (d.data() as { resourceId?: unknown }).resourceId;
      if (typeof resourceId === 'string' && resourceId.trim()) {
        ids.add(resourceId);
      }
    });
    return { count: ids.size, capped: snap.docs.length >= cap };
  } catch (err) {
    tracker.unavailableFields.push(label);
    if (isPermissionDeniedError(err)) {
      tracker.permissionDenied = true;
    }
    return { count: null, capped: false };
  }
}

export async function adminGetCohortMetrics(): Promise<CohortMetricsSummary> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const tracker: MetricProbeTracker = { unavailableFields: [], permissionDenied: false };

  const [
    totalUsers,
    totalOrganisations,
    verifiedOrganisations,
    totalPartners,
    rawVerifiedPartnerCount,
    totalResources,
    unrecoverableResources,
    totalAssessments,
    totalPassports,
    independentlyVerifiedPassports,
    disputedPassports,
    totalImpactRecords,
    approvedImpactRecords,
    attestedImpactRecords,
    independentlyVerifiedImpactRecords,
    pendingImpactRecords,
    rejectedImpactRecords,
    openDisputes,
    completedInterviews,
    verifiedPartnersResult,
    distinctAssessedResult,
    distinctApprovedResult,
  ] = await Promise.all([
    safeCount('totalUsers', collection(db, 'users'), tracker),
    safeCount('totalOrganisations', collection(db, 'organisations'), tracker),
    safeCount(
      'verifiedOrganisations',
      query(collection(db, 'organisations'), where('verificationStatus', '==', 'VERIFIED')),
      tracker,
    ),
    safeCount('totalPartners', collection(db, 'partners'), tracker),
    safeCount(
      'rawVerifiedPartners',
      query(collection(db, 'partners'), where('verificationStatus', '==', 'VERIFIED')),
      tracker,
    ),
    safeCount('totalResources', collection(db, 'resources'), tracker),
    safeCount(
      'unrecoverableResources',
      query(collection(db, 'resources'), where('lifecycleStatus', '==', 'UNRECOVERABLE')),
      tracker,
    ),
    safeCount('totalAssessments', collection(db, 'assessments'), tracker),
    safeCount('totalPassports', collection(db, 'passports'), tracker),
    safeCount(
      'independentlyVerifiedPassports',
      query(collection(db, 'passports'), where('verificationLevel', '==', 'INDEPENDENTLY_VERIFIED')),
      tracker,
    ),
    safeCount(
      'disputedPassports',
      query(collection(db, 'passports'), where('currentStatus', '==', 'DISPUTED')),
      tracker,
    ),
    safeCount('totalImpactRecords', collection(db, 'impactRecords'), tracker),
    safeCount(
      'approvedImpactRecords',
      query(collection(db, 'impactRecords'), where('reviewStatus', '==', 'APPROVED')),
      tracker,
    ),
    safeCount(
      'attestedImpactRecords',
      query(collection(db, 'impactRecords'), where('verificationLevel', '==', 'ATTESTED')),
      tracker,
    ),
    safeCount(
      'independentlyVerifiedImpactRecords',
      query(collection(db, 'impactRecords'), where('verificationLevel', '==', 'INDEPENDENTLY_VERIFIED')),
      tracker,
    ),
    safeCount(
      'pendingImpactRecords',
      query(collection(db, 'impactRecords'), where('reviewStatus', '==', 'PENDING_REVIEW')),
      tracker,
    ),
    safeCount(
      'rejectedImpactRecords',
      query(collection(db, 'impactRecords'), where('reviewStatus', '==', 'REJECTED')),
      tracker,
    ),
    safeCount('openDisputes', query(collection(db, 'disputes'), where('status', '==', 'OPEN')), tracker),
    safeCount(
      'completedInterviews',
      query(collection(db, 'stakeholderInterviews'), where('status', '==', 'COMPLETED')),
      tracker,
    ),
    getDocs(
      query(collection(db, 'partners'), where('verificationStatus', '==', 'VERIFIED'), limit(200)),
    ).catch((err) => {
      if (isPermissionDeniedError(err)) {
        tracker.permissionDenied = true;
      }
      return null;
    }),
    safeDistinctResourceCount(
      'distinctAssessedResources',
      query(collection(db, 'assessments'), limit(500)),
      tracker,
      500,
    ),
    safeDistinctResourceCount(
      'distinctApprovedOutcomes',
      query(collection(db, 'impactRecords'), where('reviewStatus', '==', 'APPROVED'), limit(500)),
      tracker,
      500,
    ),
  ]);

  let verifiedPartners: number | null = null;
  let expiredVerifiedPartners: number | null = null;
  if (verifiedPartnersResult !== null) {
    let active = 0;
    let expired = 0;
    verifiedPartnersResult.docs.forEach((d) => {
      const expiresAt = d.data().verificationExpiresAt;
      if (typeof expiresAt === 'string' && expiresAt > nowIso) {
        active += 1;
      } else {
        expired += 1;
      }
    });
    verifiedPartners = active;
    expiredVerifiedPartners = expired;
  } else if (rawVerifiedPartnerCount === 0) {
    verifiedPartners = 0;
    expiredVerifiedPartners = 0;
  } else {
    tracker.unavailableFields.push('verifiedPartners', 'expiredVerifiedPartners');
  }

  const unavailableFields = Array.from(new Set(tracker.unavailableFields));
  const errorMessage =
    unavailableFields.length === 0
      ? null
      : tracker.permissionDenied
        ? 'One or more aggregate metric queries were denied by Firestore permissions. Confirm your administrator role and retry.'
        : 'Some aggregate metric queries failed or timed out. Unavailable values are not assumed to be zero.';

  return {
    totalUsers,
    totalOrganisations,
    verifiedOrganisations,
    totalPartners,
    verifiedPartners,
    expiredVerifiedPartners,
    totalResources,
    unrecoverableResources,
    totalAssessments,
    distinctAssessedResources: distinctAssessedResult.count,
    assessmentsSampleCapped: distinctAssessedResult.capped,
    totalPassports,
    independentlyVerifiedPassports,
    disputedPassports,
    totalImpactRecords,
    approvedImpactRecords,
    distinctApprovedOutcomes: distinctApprovedResult.count,
    approvedOutcomesSampleCapped: distinctApprovedResult.capped,
    attestedImpactRecords,
    independentlyVerifiedImpactRecords,
    pendingImpactRecords,
    rejectedImpactRecords,
    openDisputes,
    completedInterviews,
    unavailableFields,
    permissionDenied: tracker.permissionDenied,
    errorMessage,
    computedAt: nowIso,
  };
}
