import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import type { AuditLogEntry } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';

export interface CreateAuditLogInput {
  actorUid: string;
  organisationId: string | null;
  action: string;
  targetCollection: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}

export function buildAuditLogPayload(
  input: CreateAuditLogInput,
  createdAt = new Date().toISOString(),
): Omit<AuditLogEntry, 'id'> {
  return {
    actorUid: input.actorUid,
    organisationId: input.organisationId,
    action: input.action,
    targetCollection: input.targetCollection,
    targetId: input.targetId,
    metadata: input.metadata ?? {},
    createdAt,
  };
}

export async function recordAuditLog(input: CreateAuditLogInput): Promise<void> {
  const { db } = getFirebaseServices();
  await addDoc(collection(db, 'auditLogs'), buildAuditLogPayload(input));
}

export async function listAuditLogs(options: {
  organisationId?: string | null;
  actorUid?: string;
  pageSize?: number;
}): Promise<AuditLogEntry[]> {
  const { db } = getFirebaseServices();
  const maxItems = options.pageSize ?? 25;

  const q = options.organisationId
    ? query(
        collection(db, 'auditLogs'),
        where('organisationId', '==', options.organisationId),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      )
    : options.actorUid
      ? query(
          collection(db, 'auditLogs'),
          where('actorUid', '==', options.actorUid),
          orderBy('createdAt', 'desc'),
          limit(maxItems),
        )
      : query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(maxItems));

  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) }));
}
