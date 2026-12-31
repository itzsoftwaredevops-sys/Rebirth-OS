import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RegisterPage } from '@/features/auth/AuthPages';
import { AuthGuard } from '@/features/auth/RouteGuards';
import { registerAccount, recordPolicyAcceptance } from '@/services/authService';
import { getFirebaseServices } from '@/infrastructure/firebase/client';

const session = vi.hoisted(() => ({
  firebaseUser: null as null | { uid: string },
  profile: null as null | { uid: string },
  refreshSession: vi.fn(),
  signOut: vi.fn(),
  loading: false,
}));
vi.mock('@/features/auth/AuthContext', () => ({ useAuth: () => session }));
vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => { throw new Error('Unexpected Firebase access'); }),
}));

function directVisit() {
  return render(
    <MemoryRouter initialEntries={['/auth/register?open=1']}>
      <Routes>
        <Route path="/auth/register" element={<RegisterPage />} />
        <Route path="/app" element={<AuthGuard>Workspace</AuthGuard>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Closed registration by default', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.firebaseUser = null;
    session.profile = null;
  });

  it('shows an informational page without inputs and preserves existing-account access', () => {
    const { container } = directVisit();
    expect(screen.getByRole('heading', { name: 'Registration is paused' })).toBeVisible();
    expect(container.querySelector('input, form')).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/login');
    expect(screen.getByRole('link', { name: 'Reset your password' })).toHaveAttribute('href', '/auth/forgot-password');
  });

  it('provides retry and sign-out without collecting terms or exposing protected content', async () => {
    session.firebaseUser = { uid: 'pending' };
    const { container } = directVisit();
    expect(await screen.findByText('Profile Unavailable')).toBeVisible();
    expect(container.querySelector('input, form, a[href="/auth/register"]')).toBeNull();
    expect(screen.queryByText('Workspace')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(session.refreshSession).toHaveBeenCalledTimes(1);
    expect(session.signOut).toHaveBeenCalledTimes(1);
  });

  it('keeps access to the workspace for existing users', async () => {
    session.firebaseUser = { uid: 'active' };
    session.profile = { uid: 'active' };
    directVisit();
    expect(await screen.findByText('Workspace')).toBeVisible();
  });

  it('blocks signup, incomplete session setup and new policy acknowledgements before Firebase', async () => {
    const info = {
      email: 'synthetic@example.invalid', displayName: 'Demo', acceptedTerms: true as const,
      countryCode: 'NG', locale: 'en-NG',
    };
    await expect(registerAccount({ ...info, password: 'Fixture123!' })).rejects.toThrow('paused');
    await expect(registerAccount(info)).rejects.toThrow('paused');
    await expect(recordPolicyAcceptance('active')).rejects.toThrow('paused');
    expect(getFirebaseServices).not.toHaveBeenCalled();
  });
});
