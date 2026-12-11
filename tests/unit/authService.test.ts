import { describe, expect, it } from 'vitest';
import { sanitizeAuthError } from '@/services/authService';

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
