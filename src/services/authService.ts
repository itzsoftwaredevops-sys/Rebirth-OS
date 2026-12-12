import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import type { UserProfile } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import type { LoginInput, RegisterAccountInput } from '@/validation/schemas';
import { recordAuditLog } from './auditService';

/**
 * Maps Firebase Auth errors to user-safe messages that do not reveal
 * whether an email account exists (anti-enumeration protection).
 */
export function sanitizeAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'Unable to complete registration with these details. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Password does not meet security requirements. Use at least 8 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting authentication service. Please check your connection.';
    default:
      return 'Authentication request could not be completed. Please try again.';
  }
}

export async function registerAccount(input: RegisterAccountInput): Promise<UserProfile> {
  const { auth, db } = getFirebaseServices();
  const credential = await createUserWithEmailAndPassword(auth, input.email, input.password);

  await updateProfile(credential.user, { displayName: input.displayName });

  const now = new Date().toISOString();
  const profile: UserProfile = {
    uid: credential.user.uid,
    displayName: input.displayName,
    email: input.email.toLowerCase(),
    countryCode: input.countryCode.toUpperCase(),
    locale: input.locale,
    platformRole: 'USER',
    status: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'users', credential.user.uid), profile);

  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Non-fatal in local emulator or offline setups
  }

  await recordAuditLog({
    actorUid: credential.user.uid,
    organisationId: null,
    action: 'ACCOUNT_REGISTERED',
    targetCollection: 'users',
    targetId: credential.user.uid,
    metadata: { countryCode: profile.countryCode },
  });

  return profile;
}

export async function loginAccount(input: LoginInput): Promise<void> {
  const { auth } = getFirebaseServices();
  await signInWithEmailAndPassword(auth, input.email, input.password);
}

export async function logoutAccount(): Promise<void> {
  const { auth } = getFirebaseServices();
  await signOut(auth);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { auth } = getFirebaseServices();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  const { auth } = getFirebaseServices();
  if (!auth.currentUser) {
    throw new Error('No authenticated session.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const { db } = getFirebaseServices();
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

export async function updateUserProfile(
  uid: string,
  updates: Pick<UserProfile, 'displayName' | 'countryCode' | 'locale'>,
): Promise<void> {
  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'users', uid), {
    displayName: updates.displayName.trim(),
    countryCode: updates.countryCode.toUpperCase(),
    locale: updates.locale,
    updatedAt: new Date().toISOString(),
  });
}

export async function requestAccountDeletion(uid: string, reason: string): Promise<void> {
  const { db } = getFirebaseServices();
  // Log audit entry while account is still ACTIVE so Firestore rules permit the append-only write
  await recordAuditLog({
    actorUid: uid,
    organisationId: null,
    action: 'ACCOUNT_DELETION_REQUESTED',
    targetCollection: 'users',
    targetId: uid,
    metadata: { reason: reason.trim().slice(0, 300) },
  });
  await updateDoc(doc(db, 'users', uid), {
    status: 'DELETION_REQUESTED',
    updatedAt: new Date().toISOString(),
  });
}
