import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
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
 * custodian UIDs) before rendering a public QR passport view.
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

  await addDoc(collection(db, 'passports', passportRef.id, 'events'), {
    ...genesisBase,
    eventHash: genesisHash,
  });

  await updateDoc(doc(db, 'passports', passportRef.id), {
    latestEventHash: genesisHash,
  });

  await recordAuditLog({
    actorUid,
    organisationId: resource.organisationId,
    action: 'PASSPORT_ISSUED',
    targetCollection: 'passports',
    targetId: passportRef.id,
    metadata: { passportNumber, resourceId: resource.id },
  });

  return {
    id: passportRef.id,
    ...initialPassportData,
    latestEventHash: genesisHash,
  };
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
  const snap = await getDocs(
    query(
      collection(db, 'passports'),
      where('passportNumber', '==', passportNumber.trim().toUpperCase()),
      where('publicVisibility', '==', 'PUBLIC'),
      limit(1),
    ),
  );

  if (snap.empty) return null;
  const passportDoc = snap.docs[0];
  const passport: DigitalRebirthPassport = {
    id: passportDoc.id,
    ...(passportDoc.data() as Omit<DigitalRebirthPassport, 'id'>),
  };
  const events = await listPassportEvents(passport.id);
  return sanitizePublicPassport(passport, events);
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

  const eventRef = await addDoc(collection(db, 'passports', options.passport.id, 'events'), {
    ...eventBase,
    eventHash,
  });

  const nextStatus = EVENT_TO_LIFECYCLE[options.input.eventType] ?? options.passport.currentStatus;

  await updateDoc(doc(db, 'passports', options.passport.id), {
    currentCustodianId: options.input.newCustodianId,
    currentStatus: nextStatus,
    verificationLevel:
      options.verificationLevel === 'INDEPENDENTLY_VERIFIED' ||
      (options.verificationLevel === 'ATTESTED' && options.passport.verificationLevel === 'RECORDED')
        ? options.verificationLevel
        : options.passport.verificationLevel,
    finalOutcome: options.finalOutcome ?? options.passport.finalOutcome,
    latestEventHash: eventHash,
    updatedAt: now,
  });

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
  const nextVisibility = passport.publicVisibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
  await updateDoc(doc(db, 'passports', passport.id), {
    publicVisibility: nextVisibility,
    updatedAt: new Date().toISOString(),
  });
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
