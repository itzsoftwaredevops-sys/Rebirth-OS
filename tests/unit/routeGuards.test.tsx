import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminGuard, AuthGuard } from '@/features/auth/RouteGuards';
import type { AuthContextValue } from '@/features/auth/AuthContext';

const mockUseAuth = vi.fn<() => AuthContextValue>();

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

const activeProfile: NonNullable<AuthContextValue['profile']> = {
  uid: 'u1',
  displayName: 'Test User',
  email: 'test@example.com',
  countryCode: 'NG',
  locale: 'en-NG',
  platformRole: 'USER',
  status: 'ACTIVE',
  createdAt: '2026-12-11T00:00:00Z',
  updatedAt: '2026-12-11T00:00:00Z',
};

function baseAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    firebaseUser: null,
    profile: null,
    memberships: [],
    activeOrgId: null,
    activeMembership: null,
    loading: false,
    sessionError: null,
    isSuspended: false,
    isDeletionRequested: false,
    isPlatformAdmin: false,
    setActiveOrgId: vi.fn(),
    refreshSession: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('AuthGuard and AdminGuard', () => {
  it('redirects unauthenticated users from /app to /auth/login', () => {
    mockUseAuth.mockReturnValue(baseAuth());
    render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/auth/login" element={<div>Login Page</div>} />
          <Route path="/app" element={<AuthGuard><div>Protected App</div></AuthGuard>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Protected App')).not.toBeInTheDocument();
  });

  it('blocks suspended accounts from accessing protected routes', () => {
    mockUseAuth.mockReturnValue(
      baseAuth({
        firebaseUser: { uid: 'u1' } as AuthContextValue['firebaseUser'],
        profile: { ...activeProfile, status: 'SUSPENDED' },
        isSuspended: true,
      }),
    );

    render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<AuthGuard><div>Protected App</div></AuthGuard>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Account Suspended')).toBeInTheDocument();
    expect(screen.queryByText('Protected App')).not.toBeInTheDocument();
  });

  it('blocks DELETION_REQUESTED accounts from accessing protected routes', () => {
    mockUseAuth.mockReturnValue(
      baseAuth({
        firebaseUser: { uid: 'u1' } as AuthContextValue['firebaseUser'],
        profile: { ...activeProfile, status: 'DELETION_REQUESTED' },
        isDeletionRequested: true,
      }),
    );

    render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<AuthGuard><div>Protected App</div></AuthGuard>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Account Deletion Pending')).toBeInTheDocument();
    expect(screen.queryByText('Protected App')).not.toBeInTheDocument();
  });

  it('blocks protected access when user profile failed to load', () => {
    mockUseAuth.mockReturnValue(
      baseAuth({
        firebaseUser: { uid: 'u1' } as AuthContextValue['firebaseUser'],
        profile: null,
        sessionError: 'Unable to load your user profile from Firestore.',
      }),
    );

    render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<AuthGuard><div>Protected App</div></AuthGuard>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Profile Unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Protected App')).not.toBeInTheDocument();
  });

  it('blocks non-admin users from AdminGuard routes', () => {
    mockUseAuth.mockReturnValue(
      baseAuth({
        firebaseUser: { uid: 'u1' } as AuthContextValue['firebaseUser'],
        profile: activeProfile,
        isPlatformAdmin: false,
      }),
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminGuard><div>Admin Console</div></AdminGuard>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Access Restricted')).toBeInTheDocument();
    expect(screen.queryByText('Admin Console')).not.toBeInTheDocument();
  });

  it('allows active platform admins into AdminGuard routes', () => {
    mockUseAuth.mockReturnValue(
      baseAuth({
        firebaseUser: { uid: 'admin-1' } as AuthContextValue['firebaseUser'],
        profile: { ...activeProfile, uid: 'admin-1', platformRole: 'SUPER_ADMIN' },
        isPlatformAdmin: true,
      }),
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminGuard><div>Admin Console</div></AdminGuard>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Admin Console')).toBeInTheDocument();
  });
});
