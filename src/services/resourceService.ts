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
import { canTransitionLifecycleStatus } from '@/domain/lifecycle';
import type { ResourceLifecycleStatus, ResourceRecord } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import type { ResourceRegistrationInput } from '@/validation/schemas';
import { recordAuditLog } from './auditService';

export async function createResource(
  actorUid: string,
  organisationId: string | null,
  input: ResourceRegistrationInput,
): Promise<ResourceRecord> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();

  const payload: Omit<ResourceRecord, 'id'> = {
    ownerUid: actorUid,
    organisationId,
    categoryId: input.categoryId,
    title: input.title,
    description: input.description,
    manufacturer: input.manufacturer?.trim() || null,
    model: input.model?.trim() || null,
    condition: input.condition,
    approximateAgeYears: input.approximateAgeYears ?? null,
    quantity: input.quantity,
    estimatedWeightGrams: input.estimatedWeightGrams ?? null,
    measuredWeightGrams: null,
    countryCode: input.countryCode.toUpperCase(),
    region: input.region,
    city: input.city,
    recoveryPreference: input.recoveryPreference,
    ownershipDeclared: true,
    evidenceReferences: input.evidenceReferences,
    contactPreferences: input.contactPreferences,
    consentAcceptedAt: now,
    lifecycleStatus: 'REGISTERED',
    visibility: 'PRIVATE_ORG',
    createdAt: now,
    updatedAt: now,
  };

  const ref = await addDoc(collection(db, 'resources'), payload);

  await recordAuditLog({
    actorUid,
    organisationId,
    action: 'RESOURCE_REGISTERED',
    targetCollection: 'resources',
    targetId: ref.id,
    metadata: {
      title: payload.title,
      categoryId: payload.categoryId,
      condition: payload.condition,
    },
  });

  return { id: ref.id, ...payload };
}

export async function listResources(options: {
  ownerUid: string;
  organisationId: string | null;
  pageSize?: number;
}): Promise<ResourceRecord[]> {
  const { db } = getFirebaseServices();
  const maxItems = options.pageSize ?? 30;

  const q = options.organisationId
    ? query(
        collection(db, 'resources'),
        where('organisationId', '==', options.organisationId),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      )
    : query(
        collection(db, 'resources'),
        where('ownerUid', '==', options.ownerUid),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ResourceRecord, 'id'>) }));
}

export async function getResourceById(resourceId: string): Promise<ResourceRecord | null> {
  const { db } = getFirebaseServices();
  const snap = await getDoc(doc(db, 'resources', resourceId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<ResourceRecord, 'id'>) };
}

export async function transitionResourceStatus(
  resource: ResourceRecord,
  nextStatus: ResourceLifecycleStatus,
  actorUid: string,
): Promise<void> {
  if (!canTransitionLifecycleStatus(resource.lifecycleStatus, nextStatus)) {
    throw new Error(
      `Invalid lifecycle transition from ${resource.lifecycleStatus} to ${nextStatus}.`,
    );
  }

  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'resources', resource.id), {
    lifecycleStatus: nextStatus,
    updatedAt: new Date().toISOString(),
  });

  await recordAuditLog({
    actorUid,
    organisationId: resource.organisationId,
    action: 'RESOURCE_STATUS_TRANSITIONED',
    targetCollection: 'resources',
    targetId: resource.id,
    metadata: { from: resource.lifecycleStatus, to: nextStatus },
  });
}
