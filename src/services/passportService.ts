import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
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
import { recordAuditLog } from './auditService';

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

  const passportRef = await addDoc(collection(db, 'passports'), initialPassportData);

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

  const eventRef = await addDoc(
    collection(db, 'passports', passportRef.id, 'events'),
    genesisEventData,
  );

  await updateDoc(doc(db, 'passports', passportRef.id), {
    latestEventHash: genesisHash,
  });

  const issuedPassport: DigitalRebirthPassport = {
    id: passportRef.id,
    ...initialPassportData,
    latestEventHash: genesisHash,
  };

  // Publish zero-PII public projection for QR lookup
  await setDoc(doc(db, 'publicPassports', passportNumber), buildPublicPassportDoc(issuedPassport));
  await setDoc(
    doc(db, 'publicPassports', passportNumber, 'events', eventRef.id),
    buildPublicEventDoc(genesisEventData),
  );

  await recordAuditLog({
    actorUid,
    organisationId: resource.organisationId,
    action: 'PASSPORT_ISSUED',
    targetCollection: 'passports',
    targetId: passportRef.id,
    metadata: { passportNumber, resourceId: resource.id },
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
  const now = new Date().toISOString();

  const eventBase = {
    passportId: options.passport.id,
    eventType: options.input.eventType,
    previousCustodianId: options.passport.currentCustodianId,
    newCustodianId: options.input.newCustodianId,
    actorUid: options.actorUid,
    organisationId: options.passport.organisationId,
    timestamp: now,
    location: options.input.location,
    evidenceReference: options.input.evidenceReference?.trim() || null,
    notes: options.input.notes,
    verificationLevel: options.verificationLevel,
    previousEventHash: options.passport.latestEventHash,
    schemaVersion: CUSTODY_EVENT_SCHEMA_VERSION,
  };

  const eventHash = await computeCustodyEventHash(eventBase);
  const eventPayload = { ...eventBase, eventHash };

  const eventRef = await addDoc(
    collection(db, 'passports', options.passport.id, 'events'),
    eventPayload,
  );

  const nextStatus = EVENT_TO_LIFECYCLE[options.input.eventType] ?? options.passport.currentStatus;
  const nextVerificationLevel =
    options.verificationLevel === 'INDEPENDENTLY_VERIFIED' ||
    (options.verificationLevel === 'ATTESTED' && options.passport.verificationLevel === 'RECORDED')
      ? options.verificationLevel
      : options.passport.verificationLevel;
  const nextFinalOutcome = options.finalOutcome ?? options.passport.finalOutcome;

  await updateDoc(doc(db, 'passports', options.passport.id), {
    currentCustodianId: options.input.newCustodianId,
    currentStatus: nextStatus,
    verificationLevel: nextVerificationLevel,
    finalOutcome: nextFinalOutcome,
    latestEventHash: eventHash,
    updatedAt: now,
  });

  if (options.passport.publicVisibility === 'PUBLIC') {
    const updatedPassport: DigitalRebirthPassport = {
      ...options.passport,
      currentStatus: nextStatus,
      verificationLevel: nextVerificationLevel,
      finalOutcome: nextFinalOutcome,
      latestEventHash: eventHash,
      updatedAt: now,
    };
    await setDoc(
      doc(db, 'publicPassports', options.passport.passportNumber),
      buildPublicPassportDoc(updatedPassport),
    );
    await setDoc(
      doc(db, 'publicPassports', options.passport.passportNumber, 'events', eventRef.id),
      buildPublicEventDoc(eventPayload),
    );
  }

  await recordAuditLog({
    actorUid: options.actorUid,
    organisationId: options.passport.organisationId,
    action: 'CUSTODY_EVENT_RECORDED',
    targetCollection: `passports/${options.passport.id}/events`,
    targetId: eventRef.id,
    metadata: {
      eventType: options.input.eventType,
      verificationLevel: options.verificationLevel,
    },
  });

  return { id: eventRef.id, ...eventBase, eventHash };
}

export async function togglePassportVisibility(
  passport: DigitalRebirthPassport,
  actorUid: string,
): Promise<'PUBLIC' | 'PRIVATE'> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const nextVisibility = passport.publicVisibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';

  await updateDoc(doc(db, 'passports', passport.id), {
    publicVisibility: nextVisibility,
    updatedAt: now,
  });

  if (nextVisibility === 'PRIVATE') {
    await deleteDoc(doc(db, 'publicPassports', passport.passportNumber)).catch(() => undefined);
  } else {
    const updatedPassport: DigitalRebirthPassport = {
      ...passport,
      publicVisibility: 'PUBLIC',
      updatedAt: now,
    };
    await setDoc(
      doc(db, 'publicPassports', passport.passportNumber),
      buildPublicPassportDoc(updatedPassport),
    );
    const events = await listPassportEvents(passport.id);
    for (const ev of events) {
      const evRef = doc(db, 'publicPassports', passport.passportNumber, 'events', ev.id);
      const existing = await getDoc(evRef);
      if (!existing.exists()) {
        await setDoc(evRef, buildPublicEventDoc(ev));
      }
    }
  }

  await recordAuditLog({
    actorUid,
    organisationId: passport.organisationId,
    action: 'PASSPORT_VISIBILITY_UPDATED',
    targetCollection: 'passports',
    targetId: passport.id,
    metadata: { publicVisibility: nextVisibility },
  });
  return nextVisibility;
}
