import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';
import { canTransitionLifecycleStatus } from '@/domain/lifecycle';
import {
  formatPublicLocation,
  sanitizePublicHardwareField,
  sanitizePublicLocation,
  sanitizePublicResourceTitle,
} from '@/domain/privacy';
import {
  CUSTODY_EVENT_SCHEMA_VERSION,
  GENESIS_EVENT_HASH,
  computeCustodyEventHash,
  generatePassportNumber,
} from '@/domain/passport';
import type {
  CustodyEvent,
  DigitalRebirthPassport,
  RecoveryOutcomeType,
  ResourceLifecycleStatus,
  ResourceRecord,
  VerificationLevel,
} from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import type { CustodyEventFormInput } from '@/validation/schemas';
import { buildAuditLogPayload } from './auditService';

export class PassportConflictError extends Error {
  constructor(message = 'Passport record changed concurrently. Refresh and try again.') {
    super(message);
    this.name = 'PassportConflictError';
  }
}

const VERIFICATION_RANK: Record<VerificationLevel, number> = {
  RECORDED: 1,
  ATTESTED: 2,
  INDEPENDENTLY_VERIFIED: 3,
};

export interface PublicPassportProjection {
  passportNumber: string;
  resourceTitle: string;
  categoryId: string;
  manufacturer: string | null;
  model: string | null;
  condition: DigitalRebirthPassport['condition'];
  currentStatus: ResourceLifecycleStatus;
  verificationLevel: VerificationLevel;
  finalOutcome: RecoveryOutcomeType | null;
  createdAt: string;
  updatedAt: string;
  timelineStatus?: 'COMPLETE' | 'LEGACY_UNINDEXED' | 'PARTIAL_FAILURE';
  timelineNotice?: string | null;
  missingEventIds?: string[];
  timeline: Array<{
    id: string;
    eventType: CustodyEvent['eventType'];
    timestamp: string;
    location: string;
    verificationLevel: VerificationLevel;
    eventHash: string;
  }>;
}

/**
 * Strips all private identifiers (ownerUid, actorUid, organisationId, notes,
 * custodian UIDs) before rendering or storing a public QR passport view.
 */
export function sanitizePublicPassport(
  passport: DigitalRebirthPassport,
  events: readonly CustodyEvent[],
): PublicPassportProjection {
  return {
    passportNumber: passport.passportNumber,
    resourceTitle: sanitizePublicResourceTitle(passport.resourceTitle),
    categoryId: passport.categoryId,
    manufacturer: sanitizePublicHardwareField(passport.manufacturer),
    model: sanitizePublicHardwareField(passport.model),
    condition: passport.condition,
    currentStatus: passport.currentStatus,
    verificationLevel: passport.verificationLevel,
    finalOutcome: passport.finalOutcome,
    createdAt: passport.createdAt,
    updatedAt: passport.updatedAt,
    timeline: events.map((ev) => ({
      id: ev.id,
      eventType: ev.eventType,
      timestamp: ev.timestamp,
      location: sanitizePublicLocation(ev.location),
      verificationLevel: ev.verificationLevel,
      eventHash: ev.eventHash,
    })),
  };
}

function buildPublicPassportDoc(
  passport: DigitalRebirthPassport,
  publicEventIds?: readonly string[],
) {
  return {
    passportId: passport.id,
    passportNumber: passport.passportNumber,
    resourceTitle: sanitizePublicResourceTitle(passport.resourceTitle),
    categoryId: passport.categoryId,
    manufacturer: sanitizePublicHardwareField(passport.manufacturer),
    model: sanitizePublicHardwareField(passport.model),
    condition: passport.condition,
    currentStatus: passport.currentStatus,
    verificationLevel: passport.verificationLevel,
    finalOutcome: passport.finalOutcome,
    ...(publicEventIds ? { publicEventIds: [...publicEventIds] } : {}),
    createdAt: passport.createdAt,
    updatedAt: passport.updatedAt,
  };
}

function buildPublicEventDoc(ev: Omit<CustodyEvent, 'id'>) {
  return {
    eventType: ev.eventType,
    timestamp: ev.timestamp,
    location: sanitizePublicLocation(ev.location),
    verificationLevel: ev.verificationLevel,
    eventHash: ev.eventHash,
    previousEventHash: ev.previousEventHash,
    schemaVersion: ev.schemaVersion,
  };
}

export async function issuePassportForResource(
  resource: ResourceRecord,
  actorUid: string,
): Promise<DigitalRebirthPassport> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const passportNumber = generatePassportNumber(resource.countryCode);
  const safeLocation = formatPublicLocation(resource.city, resource.region, resource.countryCode);

  const initialPassportData: Omit<DigitalRebirthPassport, 'id'> = {
    resourceId: resource.id,
    ownerUid: resource.ownerUid,
    organisationId: resource.organisationId,
    passportNumber,
    resourceTitle: resource.title,
    categoryId: resource.categoryId,
    manufacturer: resource.manufacturer,
    model: resource.model,
    condition: resource.condition,
    currentStatus: resource.lifecycleStatus,
    currentCustodianId: resource.organisationId ?? resource.ownerUid,
    recoveryPartnerId: null,
    verificationLevel: 'RECORDED',
    finalOutcome: null,
    publicVisibility: 'PUBLIC',
    latestEventHash: GENESIS_EVENT_HASH,
    createdAt: now,
    updatedAt: now,
  };

  const lockRef = doc(db, 'resourcePassportLocks', resource.id);
  const resRef = doc(db, 'resources', resource.id);
  const passportRef = doc(collection(db, 'passports'));
  const eventRef = doc(collection(db, 'passports', passportRef.id, 'events'));
  const auditRef = doc(collection(db, 'auditLogs'));

  const genesisBase = {
    passportId: passportRef.id,
    eventType: 'REGISTERED' as const,
    previousCustodianId: initialPassportData.currentCustodianId,
    newCustodianId: initialPassportData.currentCustodianId,
    actorUid,
    organisationId: resource.organisationId,
    timestamp: now,
    location: safeLocation,
    evidenceReference: resource.evidenceReferences[0]?.uriOrRef ?? null,
    notes: 'Digital Rebirth Passport issued for registered resource.',
    verificationLevel: 'RECORDED' as const,
    previousEventHash: GENESIS_EVENT_HASH,
    schemaVersion: CUSTODY_EVENT_SCHEMA_VERSION,
  };

  const genesisHash = await computeCustodyEventHash(genesisBase);
  const genesisEventData = { ...genesisBase, eventHash: genesisHash };

  const issuedPassport: DigitalRebirthPassport = {
    id: passportRef.id,
    ...initialPassportData,
    latestEventHash: genesisHash,
  };

  await runTransaction(db, async (tx) => {
    const lockSnap = await tx.get(lockRef);
    const resSnap = await tx.get(resRef);

    if (lockSnap.exists()) {
      throw new PassportConflictError(
        'A Digital Rebirth Passport has already been issued for this resource.',
      );
    }
    if (!resSnap.exists()) {
      throw new Error('Resource record not found.');
    }

    tx.set(lockRef, {
      resourceId: resource.id,
      passportId: passportRef.id,
      passportNumber,
      ownerUid: resource.ownerUid,
      organisationId: resource.organisationId,
      createdByUid: actorUid,
      createdAt: now,
    });
    tx.set(passportRef, {
      ...initialPassportData,
      latestEventHash: genesisHash,
    });
    tx.set(eventRef, genesisEventData);
    tx.set(
      doc(db, 'publicPassports', passportNumber),
      buildPublicPassportDoc(issuedPassport, [eventRef.id]),
    );
    tx.set(
      doc(db, 'publicPassports', passportNumber, 'events', eventRef.id),
      buildPublicEventDoc(genesisEventData),
    );
    tx.set(
      auditRef,
      buildAuditLogPayload(
        {
          actorUid,
          organisationId: resource.organisationId,
          action: 'PASSPORT_ISSUED',
          targetCollection: 'passports',
          targetId: passportRef.id,
          metadata: { passportNumber, resourceId: resource.id },
        },
        now,
      ),
    );
  });

  return issuedPassport;
}

export async function listPassports(options: {
  ownerUid: string;
  organisationId: string | null;
  pageSize?: number;
}): Promise<DigitalRebirthPassport[]> {
  const { db } = getFirebaseServices();
  const maxItems = options.pageSize ?? 30;

  const q = options.organisationId
    ? query(
        collection(db, 'passports'),
        where('organisationId', '==', options.organisationId),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      )
    : query(
        collection(db, 'passports'),
        where('ownerUid', '==', options.ownerUid),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DigitalRebirthPassport, 'id'>) }));
}

export interface ResourcePassportLock {
  resourceId: string;
  passportId: string;
  passportNumber: string;
  ownerUid: string;
  organisationId: string | null;
  createdByUid: string;
  createdAt: string;
}

export async function getPassportLockForResource(
  resourceId: string,
): Promise<ResourcePassportLock | null> {
  const { db } = getFirebaseServices();
  const snap = await getDoc(doc(db, 'resourcePassportLocks', resourceId));
  if (!snap.exists()) return null;
  return snap.data() as ResourcePassportLock;
}

export async function getPassportById(passportId: string): Promise<DigitalRebirthPassport | null> {
  const { db } = getFirebaseServices();
  const snap = await getDoc(doc(db, 'passports', passportId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<DigitalRebirthPassport, 'id'>) };
}

export async function listPassportEvents(passportId: string): Promise<CustodyEvent[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(
      collection(db, 'passports', passportId, 'events'),
      orderBy('timestamp', 'asc'),
      limit(100),
    ),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustodyEvent, 'id'>) }));
}

export const MAX_PUBLIC_EVENT_INDEX = 100;

function validatePublicEventIdsField(
  raw: unknown,
): { kind: 'MISSING' } | { kind: 'INVALID'; reason: string } | { kind: 'VALID'; ids: string[] } {
  if (raw === undefined) {
    return { kind: 'MISSING' };
  }
  if (!Array.isArray(raw)) {
    return { kind: 'INVALID', reason: 'publicEventIds is not an array.' };
  }
  if (raw.length > MAX_PUBLIC_EVENT_INDEX) {
    return {
      kind: 'INVALID',
      reason: `publicEventIds exceeds the ${MAX_PUBLIC_EVENT_INDEX}-event transaction limit.`,
    };
  }
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string' || entry.length === 0 || entry !== entry.trim() || entry.includes('/')) {
      return { kind: 'INVALID', reason: 'publicEventIds contains a malformed event ID.' };
    }
    if (seen.has(entry)) {
      return { kind: 'INVALID', reason: 'publicEventIds contains duplicate event IDs.' };
    }
    seen.add(entry);
    ids.push(entry);
  }
  return { kind: 'VALID', ids };
}

export async function getPublicPassportByNumber(
  passportNumber: string,
): Promise<PublicPassportProjection | null> {
  const { db } = getFirebaseServices();
  const normalized = passportNumber.trim().toUpperCase();
  const publicSnap = await getDoc(doc(db, 'publicPassports', normalized));
  if (!publicSnap.exists()) return null;

  const data = publicSnap.data() as ReturnType<typeof buildPublicPassportDoc> & {
    publicEventIds?: unknown;
  };
  let eventDocs: Array<{ id: string; data: ReturnType<typeof buildPublicEventDoc> }> = [];
  let timelineStatus: PublicPassportProjection['timelineStatus'] = 'COMPLETE';
  let timelineNotice: string | null = null;
  const missingEventIds: string[] = [];

  const hasIndexProp =
    Object.prototype.hasOwnProperty.call(data, 'publicEventIds') && data.publicEventIds !== undefined;

  if (hasIndexProp) {
    const validated = validatePublicEventIdsField(data.publicEventIds);
    if (validated.kind === 'INVALID') {
      timelineStatus = 'PARTIAL_FAILURE';
      timelineNotice =
        'This public passport timeline index is invalid or exceeds limits. An administrator must reconcile it before full history can be shown.';
    } else if (validated.kind === 'VALID' && validated.ids.length > 0) {
      const results = await Promise.allSettled(
        validated.ids.map((evId) => getDoc(doc(db, 'publicPassports', normalized, 'events', evId))),
      );
      results.forEach((res, idx) => {
        const evId = validated.ids[idx]!;
        if (res.status === 'fulfilled' && res.value.exists()) {
          eventDocs.push({
            id: res.value.id,
            data: res.value.data() as ReturnType<typeof buildPublicEventDoc>,
          });
        } else {
          missingEventIds.push(evId);
        }
      });
      eventDocs.sort((a, b) => a.data.timestamp.localeCompare(b.data.timestamp));
      if (missingEventIds.length > 0) {
        timelineStatus = 'PARTIAL_FAILURE';
        timelineNotice = `${missingEventIds.length} indexed custody event(s) could not be verified or retrieved. Displayed history may be incomplete.`;
      }
    }
    // Explicit empty array [] => COMPLETE with timeline: [] and timelineNotice: null
  } else {
    // Legacy unindexed publicPassports document lacking publicEventIds
    try {
      const eventsSnap = await getDocs(
        query(
          collection(db, 'publicPassports', normalized, 'events'),
          orderBy('timestamp', 'asc'),
          limit(MAX_PUBLIC_EVENT_INDEX),
        ),
      );
      eventDocs = eventsSnap.docs.map((d) => ({
        id: d.id,
        data: d.data() as ReturnType<typeof buildPublicEventDoc>,
      }));
      timelineStatus = 'LEGACY_UNINDEXED';
      timelineNotice =
        eventsSnap.docs.length >= MAX_PUBLIC_EVENT_INDEX
          ? 'This legacy passport timeline reached the 100-event display cap and requires migration indexing.'
          : 'This legacy public passport is awaiting timeline index backfill for strict-mode compatibility.';
    } catch {
      eventDocs = [];
      timelineStatus = 'LEGACY_UNINDEXED';
      timelineNotice =
        'Timeline history is temporarily unavailable because this legacy public passport does not yet have a migrated event index.';
    }
  }

  return {
    passportNumber: data.passportNumber,
    resourceTitle: sanitizePublicResourceTitle(data.resourceTitle),
    categoryId: data.categoryId,
    manufacturer: sanitizePublicHardwareField(data.manufacturer),
    model: sanitizePublicHardwareField(data.model),
    condition: data.condition,
    currentStatus: data.currentStatus,
    verificationLevel: data.verificationLevel,
    finalOutcome: data.finalOutcome,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    timelineStatus,
    timelineNotice,
    missingEventIds,
    timeline: eventDocs.map(({ id, data: ev }) => ({
      id,
      eventType: ev.eventType,
      timestamp: ev.timestamp,
      location: sanitizePublicLocation(ev.location),
      verificationLevel: ev.verificationLevel,
      eventHash: ev.eventHash,
    })),
  };
}

const EVENT_TO_LIFECYCLE: Partial<Record<CustodyEvent['eventType'], ResourceLifecycleStatus>> = {
  ASSESSED: 'ASSESSED',
  LISTED: 'LISTED',
  MATCHED: 'MATCHED',
  COLLECTED: 'COLLECTED',
  IN_PROCESSING: 'IN_PROCESSING',
  RECOVERED: 'RECOVERED',
  DISPUTED: 'DISPUTED',
};

export async function appendCustodyEvent(options: {
  passport: DigitalRebirthPassport;
  actorUid: string;
  verificationLevel: VerificationLevel;
  input: CustodyEventFormInput;
  finalOutcome?: RecoveryOutcomeType | null;
}): Promise<CustodyEvent> {
  const { db } = getFirebaseServices();
  const passportRef = doc(db, 'passports', options.passport.id);
  const eventRef = doc(collection(db, 'passports', options.passport.id, 'events'));
  const auditRef = doc(collection(db, 'auditLogs'));

  const publicRefCandidate =
    options.passport.publicVisibility === 'PUBLIC'
      ? doc(db, 'publicPassports', options.passport.passportNumber)
      : null;

  // Read private events before transaction strictly as a candidate inventory for legacy unindexed PUBLIC docs.
  // Inside the transaction, ONLY events verified to already exist in publicPassports/{num}/events are indexed;
  // private-only history is NEVER published during appendCustodyEvent().
  const preReadPrivateEvents =
    publicRefCandidate !== null
      ? await listPassportEvents(options.passport.id).catch(() => null)
      : null;

  return runTransaction(db, async (tx) => {
    const liveSnap = await tx.get(passportRef);
    if (!liveSnap.exists()) {
      throw new Error('Digital Rebirth Passport not found.');
    }

    const livePassport = {
      id: liveSnap.id,
      ...(liveSnap.data() as Omit<DigitalRebirthPassport, 'id'>),
    };

    if (livePassport.latestEventHash !== options.passport.latestEventHash) {
      throw new PassportConflictError(
        'This passport received another custody update while you were editing. Reload and try again.',
      );
    }

    const nextStatus = EVENT_TO_LIFECYCLE[options.input.eventType] ?? livePassport.currentStatus;
    if (
      nextStatus !== livePassport.currentStatus &&
      !canTransitionLifecycleStatus(livePassport.currentStatus, nextStatus)
    ) {
      throw new Error(
        `Invalid passport lifecycle transition from ${livePassport.currentStatus} to ${nextStatus}.`,
      );
    }

    const publicRef =
      livePassport.publicVisibility === 'PUBLIC'
        ? doc(db, 'publicPassports', livePassport.passportNumber)
        : null;
    const existingPubSnap = publicRef ? await tx.get(publicRef) : null;

    let nextPublicEventIds: string[] | undefined;
    if (publicRef) {
      if (!existingPubSnap?.exists()) {
        throw new PassportConflictError(
          'This PUBLIC passport is missing its public projection. Run administrator timeline reconciliation before appending new events.',
        );
      }
      const pubData = existingPubSnap.data() as { publicEventIds?: unknown };
      const validated = validatePublicEventIdsField(pubData.publicEventIds);
      if (validated.kind === 'INVALID') {
        throw new PassportConflictError(
          `Cannot append custody event because publicEventIds is invalid: ${validated.reason} Run administrator timeline reconciliation first.`,
        );
      }
      if (validated.kind === 'VALID') {
        const merged = Array.from(new Set([...validated.ids, eventRef.id]));
        if (merged.length > MAX_PUBLIC_EVENT_INDEX) {
          throw new PassportConflictError(
            `This public passport reached the ${MAX_PUBLIC_EVENT_INDEX}-event index limit. Archive or reconcile before appending more public events.`,
          );
        }
        nextPublicEventIds = merged;
      } else {
        // Legacy unindexed PUBLIC doc: NEVER overwrite unknown history with [eventRef.id].
        // Verify backed public events via exact tx.get() only if private list is complete & within bounds.
        if (!preReadPrivateEvents || preReadPrivateEvents.length >= MAX_PUBLIC_EVENT_INDEX) {
          throw new PassportConflictError(
            'This legacy PUBLIC passport lacks a publicEventIds index and could not be safely verified before writing. Complete Stage C timeline inventory and backfill first.',
          );
        }
        const sortedPriv = [...preReadPrivateEvents].sort(
          (a, b) => a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id),
        );
        const pubMirrorChecks = await Promise.all(
          sortedPriv.map((ev) =>
            tx.get(doc(db, 'publicPassports', livePassport.passportNumber, 'events', ev.id)),
          ),
        );
        // Only include events that already have an identical public mirror (never publish private-only events)
        const backedIds: string[] = [];
        for (let i = 0; i < sortedPriv.length; i += 1) {
          const mirrorSnap = pubMirrorChecks[i];
          if (mirrorSnap?.exists()) {
            const mirrorData = mirrorSnap.data() as { eventHash?: string };
            if (mirrorData.eventHash === sortedPriv[i]!.eventHash) {
              backedIds.push(sortedPriv[i]!.id);
            }
          }
        }
        // Fail closed if any legacy public history cannot be confirmed intact
        if (sortedPriv.length > 0 && backedIds.length === 0) {
          throw new PassportConflictError(
            'This legacy PUBLIC passport has no verified indexed public events. Refusing to replace unknown history; complete Stage C timeline inventory and backfill first.',
          );
        }
        const merged = Array.from(new Set([...backedIds, eventRef.id]));
        if (merged.length > MAX_PUBLIC_EVENT_INDEX) {
          throw new PassportConflictError(
            `This legacy public passport exceeds the ${MAX_PUBLIC_EVENT_INDEX}-event index limit.`,
          );
        }
        nextPublicEventIds = merged;
      }
    }

    const now = new Date().toISOString();
    const eventBase = {
      passportId: livePassport.id,
      eventType: options.input.eventType,
      previousCustodianId: livePassport.currentCustodianId,
      newCustodianId: options.input.newCustodianId,
      actorUid: options.actorUid,
      organisationId: livePassport.organisationId,
      timestamp: now,
      location: options.input.location,
      evidenceReference: options.input.evidenceReference?.trim() || null,
      notes: options.input.notes,
      verificationLevel: options.verificationLevel,
      previousEventHash: livePassport.latestEventHash,
      schemaVersion: CUSTODY_EVENT_SCHEMA_VERSION,
    };

    const eventHash = await computeCustodyEventHash(eventBase);
    const eventPayload = { ...eventBase, eventHash };

    const nextVerificationLevel =
      VERIFICATION_RANK[options.verificationLevel] > VERIFICATION_RANK[livePassport.verificationLevel]
        ? options.verificationLevel
        : livePassport.verificationLevel;
    const nextFinalOutcome = options.finalOutcome ?? livePassport.finalOutcome;

    const updatedPassport: DigitalRebirthPassport = {
      ...livePassport,
      currentCustodianId: options.input.newCustodianId,
      currentStatus: nextStatus,
      verificationLevel: nextVerificationLevel,
      finalOutcome: nextFinalOutcome,
      latestEventHash: eventHash,
      updatedAt: now,
    };

    tx.set(eventRef, eventPayload);
    tx.update(passportRef, {
      currentCustodianId: updatedPassport.currentCustodianId,
      currentStatus: updatedPassport.currentStatus,
      verificationLevel: updatedPassport.verificationLevel,
      finalOutcome: updatedPassport.finalOutcome,
      latestEventHash: updatedPassport.latestEventHash,
      updatedAt: now,
    });

    if (publicRef && nextPublicEventIds) {
      tx.set(publicRef, buildPublicPassportDoc(updatedPassport, nextPublicEventIds));
      tx.set(
        doc(db, 'publicPassports', livePassport.passportNumber, 'events', eventRef.id),
        buildPublicEventDoc(eventPayload),
      );
    }

    tx.set(
      auditRef,
      buildAuditLogPayload(
        {
          actorUid: options.actorUid,
          organisationId: livePassport.organisationId,
          action: 'CUSTODY_EVENT_RECORDED',
          targetCollection: `passports/${livePassport.id}/events`,
          targetId: eventRef.id,
          metadata: {
            eventType: options.input.eventType,
            verificationLevel: options.verificationLevel,
            previousEventHash: livePassport.latestEventHash,
            eventHash,
          },
        },
        now,
      ),
    );

    return { id: eventRef.id, ...eventBase, eventHash };
  });
}

export async function togglePassportVisibility(
  passport: DigitalRebirthPassport,
  actorUid: string,
): Promise<'PUBLIC' | 'PRIVATE'> {
  const { db } = getFirebaseServices();
  const passportRef = doc(db, 'passports', passport.id);
  const publicRef = doc(db, 'publicPassports', passport.passportNumber);
  const auditRef = doc(collection(db, 'auditLogs'));
  const targetVisibility = passport.publicVisibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
  const events = await listPassportEvents(passport.id);

  if (events.length >= MAX_PUBLIC_EVENT_INDEX) {
    throw new PassportConflictError(
      `This passport has ${events.length} custody events (limit ${MAX_PUBLIC_EVENT_INDEX - 1} for atomic visibility toggle). Request administrator handling.`,
    );
  }

  return runTransaction(db, async (tx) => {
    const liveSnap = await tx.get(passportRef);
    if (!liveSnap.exists()) {
      throw new Error('Digital Rebirth Passport not found.');
    }

    const livePassport = {
      id: liveSnap.id,
      ...(liveSnap.data() as Omit<DigitalRebirthPassport, 'id'>),
    };

    if (livePassport.publicVisibility !== passport.publicVisibility) {
      throw new PassportConflictError(
        'Passport visibility changed concurrently. Refresh and try again.',
      );
    }

    if (livePassport.verificationLevel === 'INDEPENDENTLY_VERIFIED' && targetVisibility !== passport.publicVisibility) {
      // Final authority stays in Firestore Rules (platform admin only); surface clear message when non-admin hits it
    }

    const nextVisibility = livePassport.publicVisibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
    const existingPublicDoc = await tx.get(publicRef);
    const existingPublicEvents =
      nextVisibility === 'PUBLIC'
        ? await Promise.all(
            events.map((ev) =>
              tx.get(doc(db, 'publicPassports', livePassport.passportNumber, 'events', ev.id)),
            ),
          )
        : [];

    let publicEventRefsToDelete: Array<ReturnType<typeof doc>> = [];
    if (nextVisibility === 'PRIVATE' && existingPublicDoc.exists()) {
      // Strict Stage D compatibility: NEVER execute forbidden collection list queries on publicPassports/*/events.
      // Validate complete publicEventIds inside the transaction and verify backing events atomically before any write.
      const pubData = existingPublicDoc.data() as { publicEventIds?: unknown };
      const validated = validatePublicEventIdsField(pubData.publicEventIds);
      if (validated.kind === 'MISSING') {
        throw new PassportConflictError(
          'Cannot safely hide this legacy PUBLIC passport because its publicEventIds index is missing. Complete Stage C timeline backfill or request an administrator to remove public mirrors safely.',
        );
      }
      if (validated.kind === 'INVALID') {
        throw new PassportConflictError(
          `Cannot safely hide this PUBLIC passport: ${validated.reason} Request administrator reconciliation before changing visibility.`,
        );
      }
      if (events.length > 0 && validated.ids.length === 0) {
        throw new PassportConflictError(
          'Public timeline index is empty while private custody events exist. Verify with an administrator before hiding to prevent orphaned public records.',
        );
      }

      const candidateEventIds = Array.from(
        new Set([...validated.ids, ...events.map((ev) => ev.id)]),
      );
      if (candidateEventIds.length > MAX_PUBLIC_EVENT_INDEX) {
        throw new PassportConflictError(
          `Public event cleanup exceeds the ${MAX_PUBLIC_EVENT_INDEX}-document atomic limit. Request administrator cleanup.`,
        );
      }

      // Check every indexed/known public event via exact tx.get() so missing backing events abort cleanly
      const mirrorSnaps = await Promise.all(
        candidateEventIds.map((evId) =>
          tx.get(doc(db, 'publicPassports', livePassport.passportNumber, 'events', evId)),
        ),
      );
      publicEventRefsToDelete = [];
      for (let i = 0; i < candidateEventIds.length; i += 1) {
        if (mirrorSnaps[i]?.exists()) {
          publicEventRefsToDelete.push(
            doc(db, 'publicPassports', livePassport.passportNumber, 'events', candidateEventIds[i]!),
          );
        }
      }
    }

    const now = new Date().toISOString();
    tx.update(passportRef, {
      publicVisibility: nextVisibility,
      updatedAt: now,
    });

    if (nextVisibility === 'PRIVATE') {
      if (existingPublicDoc.exists()) {
        tx.delete(publicRef);
      }
      publicEventRefsToDelete.forEach((evRef) => {
        tx.delete(evRef);
      });
    } else {
      const updatedPassport: DigitalRebirthPassport = {
        ...livePassport,
        publicVisibility: 'PUBLIC',
        updatedAt: now,
      };
      tx.set(
        publicRef,
        buildPublicPassportDoc(
          updatedPassport,
          events.map((ev) => ev.id),
        ),
      );
      events.forEach((ev, idx) => {
        if (!existingPublicEvents[idx]?.exists()) {
          tx.set(
            doc(db, 'publicPassports', livePassport.passportNumber, 'events', ev.id),
            buildPublicEventDoc(ev),
          );
        }
      });
    }

    tx.set(
      auditRef,
      buildAuditLogPayload(
        {
          actorUid,
          organisationId: livePassport.organisationId,
          action: 'PASSPORT_VISIBILITY_UPDATED',
          targetCollection: 'passports',
          targetId: livePassport.id,
          metadata: { publicVisibility: nextVisibility },
        },
        now,
      ),
    );

    return nextVisibility;
  });
}
