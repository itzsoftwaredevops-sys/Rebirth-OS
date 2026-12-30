import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { User as FirebaseUser } from 'firebase/auth';

const mockReload = vi.fn<() => Promise<void>>();
const mockAuthState = {
  currentUser: null as FirebaseUser | null,
};
let authStateListener: ((user: FirebaseUser | null) => void) | null = null;

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth, cb: (user: FirebaseUser | null) => void) => {
    authStateListener = cb;
    cb(mockAuthState.currentUser);
    return () => {
      authStateListener = null;
    };
  }),
}));

vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => ({ auth: mockAuthState })),
}));

vi.mock('@/services/authService', () => ({
  getUserProfile: vi.fn(async () => ({
    uid: 'u-refresh',
    displayName: 'Refresh Tester',
    email: 'refresh@example.org',
    countryCode: 'NG',
    locale: 'en-NG',
    platformRole: 'USER',
    status: 'ACTIVE',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  })),
  logoutAccount: vi.fn(async () => undefined),
}));

vi.mock('@/services/organisationService', () => ({
  listUserOrganisations: vi.fn(async () => []),
}));

import { AuthProvider, useAuth } from '@/features/auth/AuthContext';

function RefreshProbe() {
  const { firebaseUser, refreshSession } = useAuth();
  return (
    <div>
      <span data-testid="email-verified">{String(firebaseUser?.emailVerified)}</span>
      <button type="button" onClick={() => void refreshSession()}>
        Refresh
      </button>
    </div>
  );
}

describe('AuthContext refreshSession()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.currentUser = {
      uid: 'u-refresh',
      email: 'refresh@example.org',
      emailVerified: false,
      reload: mockReload,
    } as unknown as FirebaseUser;
    mockReload.mockImplementation(async () => {
      mockAuthState.currentUser = {
        uid: 'u-refresh',
        email: 'refresh@example.org',
        emailVerified: true,
        reload: mockReload,
      } as unknown as FirebaseUser;
    });
  });

  it('calls firebaseUser.reload() and updates emailVerified from false to true', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <RefreshProbe />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId('email-verified')).toHaveTextContent('false'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId('email-verified')).toHaveTextContent('true'));
    expect(authStateListener).not.toBeNull();
  });
});
