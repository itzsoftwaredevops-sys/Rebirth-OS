import { addDoc, collection, getDocs, limit, query, where } from 'firebase/firestore';
import type { DisputeRecord, SupportTicket } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';

export interface SupportTicketInput {
  name: string;
  email: string;
  organisation?: string;
  topic: string;
  message: string;
  userUid?: string | null;
}

export async function submitSupportTicket(input: SupportTicketInput): Promise<void> {
  const { db } = getFirebaseServices();
  await addDoc(collection(db, 'supportTickets'), {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    organisation: input.organisation?.trim() || null,
    topic: input.topic,
    message: input.message.trim(),
    userUid: input.userUid ?? null,
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  });
}

export async function listUserSupportTickets(uid: string): Promise<SupportTicket[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'supportTickets'), where('userUid', '==', uid), limit(30)),
  );
  return snap.docs
    .map((d) => {
      const data = d.data() as Omit<SupportTicket, 'id'>;
      // Strip private admin internal notes before returning to ticket submitter
      const { internalNotes: _internalNotes, ...safeTicket } = data;
      return { id: d.id, ...safeTicket };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listUserDisputes(options: {
  uid: string;
  organisationId: string | null;
}): Promise<DisputeRecord[]> {
  const { db } = getFirebaseServices();
  const q = options.organisationId
    ? query(
        collection(db, 'disputes'),
        where('organisationId', '==', options.organisationId),
        limit(30),
      )
    : query(collection(db, 'disputes'), where('reporterUid', '==', options.uid), limit(30));

  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<DisputeRecord, 'id'>) }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
