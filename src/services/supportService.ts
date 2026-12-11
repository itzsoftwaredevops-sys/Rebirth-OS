import { addDoc, collection } from 'firebase/firestore';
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
