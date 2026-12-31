import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '@/config/policies';

// Preserve open-registration coverage. The release default is tested separately.
vi.mock('@/config/registration', () => ({ REGISTRATION_PAUSED: false }));

const mockBatchOps = {
  set: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  commit: vi.fn(),
};

const mockAuthState: { currentUser: { uid: string; email: string | null } | null } = {
  currentUser: null,
};

let autoCounter = 0;

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(async (_auth, email: string) => {
    const user = { uid: 'uid-new-1', email };
    mockAuthState.currentUser = user;
    return { user };
  }),
  sendEmailVerification: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(async () => undefined),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  updateProfile: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  doc: vi.fn((arg1, ...segments: string[]) => {
    if (segments.length === 0 && arg1?.path) {
      autoCounter += 1;
      return { path: `${arg1.path}/acc-${autoCounter}`, id: `acc-${autoCounter}` };
    }
    const full = segments.join('/');
    return { path: full, id: full.split('/').pop() ?? 'doc-id' };
  }),
  getDoc: vi.fn(),
  serverTimestamp: vi.fn(() => ({ __type: 'serverTimestamp' })),
  updateDoc: vi.fn(),
  writeBatch: vi.fn(() => mockBatchOps),
}));

vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => ({
    auth: mockAuthState,
    db: {},
  })),
}));

import { createUserWithEmailAndPassword } from 'firebase/auth';
import {
  RegistrationPersistenceError,
  recordPolicyAcceptance,
  registerAccount,
  sanitizeAuthError,
} from '@/services/authService';

describe('sanitizeAuthError (anti-enumeration)', () => {
  it('returns the exact same generic message for wrong-password and user-not-found', () => {
    const wrongPassword = sanitizeAuthError({ code: 'auth/wrong-password' });
    const userNotFound = sanitizeAuthError({ code: 'auth/user-not-found' });
    const invalidCredential = sanitizeAuthError({ code: 'auth/invalid-credential' });

    expect(wrongPassword).toBe(userNotFound);
    expect(wrongPassword).toBe(invalidCredential);
    expect(wrongPassword.toLowerCase()).not.toContain('not found');
  });

  it('does not leak raw Firebase error messages on unknown errors', () => {
    const unknown = sanitizeAuthError(new Error('Firebase: internal token secret xyz'));
    expect(unknown).not.toContain('secret');
    expect(unknown).toContain('could not be completed');
  });
});

describe('LEG-03 Terms & Privacy acceptance persistence', () => {
  beforeEach(() => {
    autoCounter = 0;
    mockAuthState.currentUser = null;
    mockBatchOps.set.mockReset();
    mockBatchOps.update.mockReset();
    mockBatchOps.delete.mockReset();
    mockBatchOps.commit.mockReset().mockResolvedValue(undefined);
    vi.mocked(createUserWithEmailAndPassword).mockClear();
  });

  it('rejects registration when acceptedTerms is missing/false before touching Firebase Auth or Firestore', async () => {
    await expect(
      registerAccount({
        displayName: 'Test User',
        email: 'user@example.com',
        password: 'StrongPassword123',
        countryCode: 'NG',
        locale: 'en-NG',
        acceptedTerms: false as unknown as true,
      }),
    ).rejects.toThrow(/Terms of Service and Privacy Policy/);

    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
    expect(mockBatchOps.commit).not.toHaveBeenCalled();
  });

  it('persists profile, immutable policyAcceptances entry, and audit log with serverTimestamp atomically', async () => {
    const profile = await registerAccount({
      displayName: 'Amina Bello',
      email: 'amina@example.com',
      password: 'StrongPassword123',
      countryCode: 'NG',
      locale: 'en-NG',
      acceptedTerms: true,
    });

    expect(profile.uid).toBe('uid-new-1');
    expect(profile.platformRole).toBe('USER');
    expect(profile.termsAcceptedVersion).toBe(CURRENT_TERMS_VERSION);
    expect(profile.privacyAcceptedVersion).toBe(CURRENT_PRIVACY_VERSION);
    expect(mockBatchOps.set).toHaveBeenCalledTimes(3);
    expect(mockBatchOps.commit).toHaveBeenCalledTimes(1);

    const userDocPayload = mockBatchOps.set.mock.calls[0]?.[1];
    const acceptancePayload = mockBatchOps.set.mock.calls[1]?.[1];
    const auditPayload = mockBatchOps.set.mock.calls[2]?.[1];

    expect(userDocPayload).toMatchObject({
      uid: 'uid-new-1',
      platformRole: 'USER',
      termsAcceptedVersion: CURRENT_TERMS_VERSION,
      privacyAcceptedVersion: CURRENT_PRIVACY_VERSION,
      termsAcceptedAt: { __type: 'serverTimestamp' },
      latestPolicyAcceptanceId: 'acc-1',
      latestPolicyAcceptedAt: { __type: 'serverTimestamp' },
    });
    expect(acceptancePayload).toMatchObject({
      uid: 'uid-new-1',
      termsVersion: CURRENT_TERMS_VERSION,
      privacyVersion: CURRENT_PRIVACY_VERSION,
      acceptedAt: { __type: 'serverTimestamp' },
      source: 'REGISTRATION',
    });
    expect(auditPayload).toMatchObject({
      actorUid: 'uid-new-1',
      action: 'ACCOUNT_REGISTERED',
      targetCollection: 'users',
      targetId: 'uid-new-1',
    });
  });

  it('throws RegistrationPersistenceError when batch fails and supports safe retry without duplicate Auth creation', async () => {
    mockBatchOps.commit.mockRejectedValueOnce(new Error('Simulated Firestore unavailability'));

    await expect(
      registerAccount({
        displayName: 'Retry User',
        email: 'retry@example.com',
        password: 'StrongPassword123',
        countryCode: 'NG',
        locale: 'en-NG',
        acceptedTerms: true,
      }),
    ).rejects.toBeInstanceOf(RegistrationPersistenceError);

    // Second attempt reuses already-signed-in currentUser passwordlessly without creating a duplicate Auth account (B-4)
    await registerAccount({
      displayName: 'Retry User',
      email: 'retry@example.com',
      countryCode: 'NG',
      locale: 'en-NG',
      acceptedTerms: true,
    });

    expect(createUserWithEmailAndPassword).toHaveBeenCalledTimes(1);
    expect(mockBatchOps.commit).toHaveBeenCalledTimes(2);
  });

  it('records versioned re-acceptance with latestPolicyAcceptedAt without altering initial termsAcceptedAt', async () => {
    await expect(
      recordPolicyAcceptance('uid-new-1', { termsVersion: ' ', privacyVersion: 'v2' }),
    ).rejects.toThrow(/Valid Terms and Privacy Policy versions/);

    const result = await recordPolicyAcceptance('uid-new-1', {
      termsVersion: '2027-01-01-v2',
      privacyVersion: '2027-01-01-v2',
    });

    expect(result.termsVersion).toBe('2027-01-01-v2');
    expect(result.privacyVersion).toBe('2027-01-01-v2');
    const updatePayload = mockBatchOps.update.mock.calls[0]?.[1];
    expect(updatePayload).toMatchObject({
      termsAcceptedVersion: '2027-01-01-v2',
      privacyAcceptedVersion: '2027-01-01-v2',
      latestPolicyAcceptanceId: 'acc-1',
      latestPolicyAcceptedAt: { __type: 'serverTimestamp' },
    });
    expect(updatePayload).not.toHaveProperty('termsAcceptedAt');
    expect(mockBatchOps.set).toHaveBeenCalledTimes(2); // policyAcceptance + auditLog
    expect(mockBatchOps.commit).toHaveBeenCalledTimes(1);
  });
});
