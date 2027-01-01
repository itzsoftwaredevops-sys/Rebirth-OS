import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '@/config/policies';
import { SettingsPage } from '@/features/app/SettingsPage';
import { VerifyEmailPage } from '@/features/auth/AuthPages';
import { PrivacyPolicyPage, TermsOfServicePage } from '@/features/public/PublicPages';

const mocks = vi.hoisted(() => ({
  request: vi.fn(), refresh: vi.fn(), resend: vi.fn(),
  user: { uid: 'qa', emailVerified: false } as null | { uid: string; emailVerified: boolean },
}));
vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ firebaseUser: mocks.user, refreshSession: mocks.refresh }),
}));
vi.mock('@/components/layout/AppShellLayout', () => ({
  AppShellLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/services/authService', () => ({
  requestAccountDeletion: mocks.request, resendVerificationEmail: mocks.resend,
}));

describe('Account request, verification and policy copy', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.user = { uid: 'qa', emailVerified: false };
  });

  it('shows both review IDs on their respective notices without a promise of anonymity', () => {
    const view = render(<MemoryRouter><PrivacyPolicyPage /></MemoryRouter>);
    expect(screen.getByText(new RegExp(CURRENT_PRIVACY_VERSION))).toBeVisible();
    expect(screen.getByText(/deletion log includes your account ID/i)).toBeVisible();
    expect(screen.queryByText(/retained in anonymized form/i)).toBeNull();
    view.rerender(<MemoryRouter><TermsOfServicePage /></MemoryRouter>);
    expect(screen.getByText(new RegExp(CURRENT_TERMS_VERSION))).toBeVisible();
    expect(screen.getByText(/external legal review pending/i)).toBeVisible();
  });

  it('requires confirmation and never collects a free-text reason', async () => {
    render(<SettingsPage />);
    const submit = screen.getByRole('button', { name: /Request Account Deletion/i });
    expect(submit).toBeDisabled();
    expect(screen.queryByLabelText(/reason/i)).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: /lose workspace access/i }));
    fireEvent.click(submit);
    expect(await screen.findByText(/request is pending review/i)).toBeVisible();
    expect(mocks.request).toHaveBeenCalledWith('qa');
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(submit).toBeDisabled();
  });

  it('distinguishes a lost refresh from a failed request', async () => {
    mocks.refresh.mockRejectedValueOnce(new Error('offline'));
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Request Account Deletion/i }));
    expect(await screen.findByText(/Request recorded. Reload/i)).toBeVisible();
    expect(mocks.request).toHaveBeenCalledOnce();
  });

  it('preserves a retry on submission failure and hides internal errors', async () => {
    mocks.request.mockRejectedValueOnce(new Error('internal detail'));
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole('checkbox'));
    const submit = screen.getByRole('button', { name: /Request Account Deletion/i });
    fireEvent.click(submit);
    expect(await screen.findByText(/could not confirm your request/i)).toBeVisible();
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(screen.queryByText(/internal detail/)).toBeNull();
    expect(submit).toBeEnabled();
  });

  it('does not claim delivery when opening the page or after a failed resend', async () => {
    mocks.resend.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
    render(<MemoryRouter><VerifyEmailPage /></MemoryRouter>);
    expect(screen.queryByText(/we sent/i)).toBeNull();
    const send = screen.getByRole('button', { name: /resend/i });
    fireEvent.click(send);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not send/i);
    fireEvent.click(send);
    expect(await screen.findByText(/email requested/i)).toBeVisible();
  });

  it('offers no resend action when signed out or already verified', () => {
    mocks.user = null;
    const view = render(<MemoryRouter><VerifyEmailPage /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: /resend/i })).toBeNull();
    mocks.user = { uid: 'qa', emailVerified: true };
    view.rerender(<MemoryRouter><VerifyEmailPage /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: /resend/i })).toBeNull();
    expect(screen.getByText(/address is verified/i)).toBeVisible();
  });
});
