import { REGISTRATION_PAUSED } from '@/config/registration';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '@/config/policies';
import type { UserProfile } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import type {
  CompleteIncompleteRegistrationInput,
  LoginInput,
  RegisterAccountInput,
} from '@/validation/schemas';
import { buildAuditLogPayload } from './auditService';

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

/**
 * Distinct error raised when Firebase Authentication account creation succeeded (or an
 * active Auth session exists) but Firestore profile + policy-acceptance persistence failed.
 * Prevents masking persistence failures behind generic Auth error copy (B-4).
 */
export class RegistrationPersistenceError extends Error {
  constructor(
    message = 'Your authentication session exists, but saving your profile and policy acceptance failed. Retry now to finish setup.',
  ) {
    super(message);
    this.name = 'RegistrationPersistenceError';
  }
}

export async function registerAccount(
  input: RegisterAccountInput | CompleteIncompleteRegistrationInput,
): Promise<UserProfile> {
  if (REGISTRATION_PAUSED) throw new Error('Registration is temporarily paused.');
  if (input.acceptedTerms !== true) {
    throw new Error('Explicit acceptance of the Terms of Service and Privacy Policy is required.');
  }

  const { auth, db } = getFirebaseServices();
  const normalizedEmail = input.email.trim().toLowerCase();

  // Support safe passwordless retry when Firebase Auth session already exists for this email (B-4)
  let user = auth.currentUser;
  if (!user || user.email?.toLowerCase() !== normalizedEmail) {
    const password = 'password' in input ? input.password : '';
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters to create a new account.');
    }
    const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
    user = credential.user;
    await updateProfile(user, { displayName: input.displayName.trim() });
  }

  const now = new Date().toISOString();
  const acceptedServerTs = serverTimestamp();
  const acceptanceRef = doc(collection(db, 'users', user.uid, 'policyAcceptances'));
  const profile: UserProfile = {
    uid: user.uid,
    displayName: input.displayName.trim(),
    email: normalizedEmail,
    countryCode: input.countryCode.toUpperCase(),
    locale: input.locale,
    platformRole: 'USER',
    status: 'ACTIVE',
    termsAcceptedVersion: CURRENT_TERMS_VERSION,
    privacyAcceptedVersion: CURRENT_PRIVACY_VERSION,
    termsAcceptedAt: acceptedServerTs,
    latestPolicyAcceptanceId: acceptanceRef.id,
    latestPolicyAcceptedAt: acceptedServerTs,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', user.uid), profile);
  batch.set(acceptanceRef, {
    uid: user.uid,
    termsVersion: CURRENT_TERMS_VERSION,
    privacyVersion: CURRENT_PRIVACY_VERSION,
    acceptedAt: acceptedServerTs,
    source: 'REGISTRATION',
  });
  batch.set(
    doc(collection(db, 'auditLogs')),
    buildAuditLogPayload(
      {
        actorUid: user.uid,
        organisationId: null,
        action: 'ACCOUNT_REGISTERED',
        targetCollection: 'users',
        targetId: user.uid,
        metadata: {
          countryCode: profile.countryCode,
          termsAcceptedVersion: CURRENT_TERMS_VERSION,
          privacyAcceptedVersion: CURRENT_PRIVACY_VERSION,
          policyAcceptanceId: acceptanceRef.id,
        },
      },
      now,
    ),
  );

  // Never report registration succeeded if Firestore profile + acceptance batch fails
  try {
    await batch.commit();
  } catch (err) {
    const detail = err instanceof Error && err.message.toLowerCase().includes('permission')
      ? 'Registration profile & policy acceptance could not be verified by database rules. Retry now to finish setup.'
      : 'Your account sign-in was created, but saving your profile and policy acceptance failed. Keep this tab open and click Create account again to finish setup.';
    throw new RegistrationPersistenceError(detail);
  }

  try {
    await sendEmailVerification(user);
  } catch {
    // Non-fatal in local emulator or offline setups
  }

  return profile;
}

export async function recordPolicyAcceptance(
  uid: string,
  versions: { termsVersion: string; privacyVersion: string } = {
    termsVersion: CURRENT_TERMS_VERSION,
    privacyVersion: CURRENT_PRIVACY_VERSION,
  },
): Promise<{ acceptanceId: string; termsVersion: string; privacyVersion: string }> {
  if (REGISTRATION_PAUSED) throw new Error('Registration is temporarily paused.');
  const termsVersion = versions.termsVersion.trim();
  const privacyVersion = versions.privacyVersion.trim();
  if (termsVersion.length < 3 || privacyVersion.length < 3) {
    throw new Error('Valid Terms and Privacy Policy versions are required.');
  }

  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const acceptedServerTs = serverTimestamp();
  const acceptanceRef = doc(collection(db, 'users', uid, 'policyAcceptances'));

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    termsAcceptedVersion: termsVersion,
    privacyAcceptedVersion: privacyVersion,
    latestPolicyAcceptanceId: acceptanceRef.id,
    latestPolicyAcceptedAt: acceptedServerTs,
    updatedAt: now,
  });
  batch.set(acceptanceRef, {
    uid,
    termsVersion,
    privacyVersion,
    acceptedAt: acceptedServerTs,
    source: 'REACCEPTANCE',
  });
  batch.set(
    doc(collection(db, 'auditLogs')),
    buildAuditLogPayload(
      {
        actorUid: uid,
        organisationId: null,
        action: 'POLICY_REACCEPTED',
        targetCollection: `users/${uid}/policyAcceptances`,
        targetId: acceptanceRef.id,
        metadata: { termsVersion, privacyVersion },
      },
      now,
    ),
  );

  await batch.commit();
  return { acceptanceId: acceptanceRef.id, termsVersion, privacyVersion };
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

// This requests a manual review. It does not erase the account or its history.
export async function requestAccountDeletion(uid: string): Promise<void> {
  const { auth, db } = getFirebaseServices();
  if (!uid || auth.currentUser?.uid !== uid) {
    throw new Error('Sign in to the account you want to delete.');
  }

  const profileRef = doc(db, 'users', uid);
  const auditRef = doc(collection(db, 'auditLogs'));
  try {
    await runTransaction(db, async (transaction) => {
      const profile = await transaction.get(profileRef);
      if (!profile.exists() || profile.data().uid !== uid) {
        throw new Error('Account profile unavailable.');
      }
      const status = profile.data().status;
      // A retry, a second tab or a lost response must not create a second request.
      if (status === 'DELETION_REQUESTED') return;
      if (status !== 'ACTIVE') throw new Error('Account is not active.');

      const now = new Date().toISOString();
      transaction.set(
        auditRef,
        buildAuditLogPayload(
          {
            actorUid: uid,
            organisationId: null,
            action: 'ACCOUNT_DELETION_REQUESTED',
            targetCollection: 'users',
            targetId: uid,
          },
          now,
        ),
      );
      transaction.update(profileRef, { status: 'DELETION_REQUESTED', updatedAt: now });
    });
  } catch (error) {
    // A competing request can make this client ineligible before its commit.
    // Only a fresh server read for this same session can confirm the pending state.
    if (
      typeof error === 'object' && error !== null && 'code' in error &&
      error.code === 'permission-denied' && auth.currentUser?.uid === uid
    ) {
      const latest = await getDocFromServer(profileRef);
      if (latest.data()?.uid === uid && latest.data()?.status === 'DELETION_REQUESTED') return;
    }
    throw error;
  }
}
