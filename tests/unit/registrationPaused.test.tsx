import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { REGISTRATION_PAUSED } from '@/config/registration';
import { RegisterPage } from '@/features/auth/AuthPages';
import { AuthGuard } from '@/features/auth/RouteGuards';

const session = vi.hoisted(() => ({
  firebaseUser: null as null | { uid: string },
  profile: null as null | { uid: string },
  refreshSession: vi.fn(),
  signOut: vi.fn(),
  loading: false,
}));
vi.mock('@/features/auth/AuthContext', () => ({ useAuth: () => session }));
vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => {
    throw new Error('Unexpected Firebase access');
  }),
}));

function directVisit() {
  return render(
    <MemoryRouter initialEntries={['/auth/register']}>
      <Routes>
        <Route path="/auth/register" element={<RegisterPage />} />
        <Route path="/app" element={<AuthGuard>Workspace</AuthGuard>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Open self-registration enabled', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.firebaseUser = null;
    session.profile = null;
  });

  it('enables REGISTRATION_PAUSED = false and renders the signup form with policy links', () => {
    expect(REGISTRATION_PAUSED).toBe(false);
    directVisit();
    expect(screen.getByRole('heading', { name: /create.*account/i })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  });

  it('shows Retry, Sign out, and Complete Registration link for incomplete authenticated sessions', async () => {
    session.firebaseUser = { uid: 'pending' };
    render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/auth/register" element={<div>Register Form</div>} />
          <Route path="/app" element={<AuthGuard>Workspace</AuthGuard>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Profile Unavailable')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Complete Registration & Accept Terms' })).toHaveAttribute(
      'href',
      '/auth/register',
    );
    expect(screen.queryByText('Workspace')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(session.refreshSession).toHaveBeenCalledTimes(1);
    expect(session.signOut).toHaveBeenCalledTimes(1);
  });

  it('keeps access to the workspace for existing users', async () => {
    session.firebaseUser = { uid: 'active' };
    session.profile = { uid: 'active' };
    render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<AuthGuard>Workspace</AuthGuard>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Workspace')).toBeVisible();
  });
});
