import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminGuard, AuthGuard } from '@/features/auth/RouteGuards';
import type { AuthContextValue } from '@/features/auth/AuthContext';

const mockUseAuth = vi.fn<() => AuthContextValue>();

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

function baseAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    firebaseUser: null,
    profile: null,
    memberships: [],
    activeOrgId: null,
    activeMembership: null,
    loading: false,
    isSuspended: false,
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

  it('blocks non-admin users from AdminGuard routes', () => {
    mockUseAuth.mockReturnValue(
      baseAuth({
        firebaseUser: { uid: 'u1' } as AuthContextValue['firebaseUser'],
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
