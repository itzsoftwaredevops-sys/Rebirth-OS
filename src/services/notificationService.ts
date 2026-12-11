import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/infrastructure/firebase/client';

export interface UserNotification {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  category: 'SYSTEM' | 'ORGANISATION' | 'CUSTODY' | 'MARKETPLACE' | 'VERIFICATION';
  read: boolean;
  createdAt: string;
}

export async function listUserNotifications(uid: string): Promise<UserNotification[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(
      collection(db, 'notifications'),
      where('recipientUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    ),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserNotification, 'id'>) }));
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'notifications', notificationId), { read: true });
}

export async function createNotification(
  input: Omit<UserNotification, 'id' | 'read' | 'createdAt'>,
): Promise<void> {
  const { db } = getFirebaseServices();
  await addDoc(collection(db, 'notifications'), {
    ...input,
    read: false,
    createdAt: new Date().toISOString(),
  });
}
