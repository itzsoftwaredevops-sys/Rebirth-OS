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
  writeBatch,
} from 'firebase/firestore';
import { canTransitionLifecycleStatus } from '@/domain/lifecycle';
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
    resourceTitle: passport.resourceTitle,
    categoryId: passport.categoryId,
    manufacturer: passport.manufacturer,
    model: passport.model,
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
      location: ev.location,
      verificationLevel: ev.verificationLevel,
      eventHash: ev.eventHash,
    })),
  };
}

function buildPublicPassportDoc(passport: DigitalRebirthPassport) {
  return {
    passportId: passport.id,
    passportNumber: passport.passportNumber,
    resourceTitle: passport.resourceTitle,
    categoryId: passport.categoryId,
    manufacturer: passport.manufacturer,
    model: passport.model,
    condition: passport.condition,
    currentStatus: passport.currentStatus,
    verificationLevel: passport.verificationLevel,
    finalOutcome: passport.finalOutcome,
    createdAt: passport.createdAt,
    updatedAt: passport.updatedAt,
  };
}

function buildPublicEventDoc(ev: Omit<CustodyEvent, 'id'>) {
  return {
    eventType: ev.eventType,
    timestamp: ev.timestamp,
    location: ev.location,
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

  const passportRef = doc(collection(db, 'passports'));
  const eventRef = doc(collection(db, 'passports', passportRef.id, 'events'));

  const genesisBase = {
    passportId: passportRef.id,
    eventType: 'REGISTERED' as const,
    previousCustodianId: initialPassportData.currentCustodianId,
    newCustodianId: initialPassportData.currentCustodianId,
    actorUid,
    organisationId: resource.organisationId,
    timestamp: now,
    location: `${resource.city}, ${resource.region}, ${resource.countryCode}`,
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

  const batch = writeBatch(db);
  batch.set(passportRef, {
    ...initialPassportData,
    latestEventHash: genesisHash,
  });
  batch.set(eventRef, genesisEventData);
  batch.set(
    doc(db, 'publicPassports', passportNumber),
    buildPublicPassportDoc(issuedPassport),
  );
  batch.set(
    doc(db, 'publicPassports', passportNumber, 'events', eventRef.id),
    buildPublicEventDoc(genesisEventData),
  );
  batch.set(
    doc(collection(db, 'auditLogs')),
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

  await batch.commit();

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

export async function getPublicPassportByNumber(
  passportNumber: string,
): Promise<PublicPassportProjection | null> {
  const { db } = getFirebaseServices();
  const normalized = passportNumber.trim().toUpperCase();
  const publicSnap = await getDoc(doc(db, 'publicPassports', normalized));
  if (!publicSnap.exists()) return null;

  const data = publicSnap.data() as ReturnType<typeof buildPublicPassportDoc>;
  const eventsSnap = await getDocs(
    query(
      collection(db, 'publicPassports', normalized, 'events'),
      orderBy('timestamp', 'asc'),
      limit(100),
    ),
  );

  return {
    passportNumber: data.passportNumber,
    resourceTitle: data.resourceTitle,
    categoryId: data.categoryId,
    manufacturer: data.manufacturer,
    model: data.model,
    condition: data.condition,
    currentStatus: data.currentStatus,
    verificationLevel: data.verificationLevel,
    finalOutcome: data.finalOutcome,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    timeline: eventsSnap.docs.map((d) => {
      const ev = d.data() as ReturnType<typeof buildPublicEventDoc>;
      return {
        id: d.id,
        eventType: ev.eventType,
        timestamp: ev.timestamp,
        location: ev.location,
        verificationLevel: ev.verificationLevel,
        eventHash: ev.eventHash,
      };
    }),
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

    if (livePassport.publicVisibility === 'PUBLIC') {
      tx.set(
        doc(db, 'publicPassports', livePassport.passportNumber),
        buildPublicPassportDoc(updatedPassport),
      );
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
  const events = targetVisibility === 'PUBLIC' ? await listPassportEvents(passport.id) : [];
  const publicEventsToDelete =
    targetVisibility === 'PRIVATE'
      ? await getDocs(
          query(collection(db, 'publicPassports', passport.passportNumber, 'events'), limit(100)),
        )
          .then((snap) => snap.docs.map((d) => d.ref))
          .catch(() => [])
      : [];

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

    const nextVisibility = livePassport.publicVisibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
    const existingPublicEvents =
      nextVisibility === 'PUBLIC'
        ? await Promise.all(
            events.map((ev) =>
              tx.get(doc(db, 'publicPassports', livePassport.passportNumber, 'events', ev.id)),
            ),
          )
        : [];
    const existingPublicDoc = nextVisibility === 'PRIVATE' ? await tx.get(publicRef) : null;

    const now = new Date().toISOString();
    tx.update(passportRef, {
      publicVisibility: nextVisibility,
      updatedAt: now,
    });

    if (nextVisibility === 'PRIVATE') {
      if (existingPublicDoc?.exists()) {
        tx.delete(publicRef);
      }
      publicEventsToDelete.forEach((evRef) => {
        tx.delete(evRef);
      });
    } else {
      const updatedPassport: DigitalRebirthPassport = {
        ...livePassport,
        publicVisibility: 'PUBLIC',
        updatedAt: now,
      };
      tx.set(publicRef, buildPublicPassportDoc(updatedPassport));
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
