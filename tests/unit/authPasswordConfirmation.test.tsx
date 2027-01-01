import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '@/config/policies';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { passwordCheck } from '@/features/auth/passwordCheck';
import { ForgotPasswordPage, LoginPage, RegisterPage } from '@/features/auth/AuthPages';
import type { AuthContextValue } from '@/features/auth/AuthContext';

// Preserve open-registration coverage. The release default is tested separately.
vi.mock('@/config/registration', () => ({ REGISTRATION_PAUSED: false }));

const mockRegisterAccount = vi.fn();
const mockLoginAccount = vi.fn();
const mockLogoutAccount = vi.fn().mockResolvedValue(undefined);
const mockRequestPasswordReset = vi.fn().mockResolvedValue(undefined);
const mockRefreshSession = vi.fn().mockResolvedValue(undefined);
const mockUseAuth = vi.fn<() => AuthContextValue>();

vi.mock('@/services/authService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/authService')>();
  return {
    ...actual,
    registerAccount: (...args: unknown[]) => mockRegisterAccount(...args),
    loginAccount: (...args: unknown[]) => mockLoginAccount(...args),
    logoutAccount: (...args: unknown[]) => mockLogoutAccount(...args),
    requestPasswordReset: (...args: unknown[]) => mockRequestPasswordReset(...args),
  };
});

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
    sessionError: null,
    isSuspended: false,
    isDeletionRequested: false,
    isPlatformAdmin: false,
    setActiveOrgId: vi.fn(),
    refreshSession: mockRefreshSession,
    signOut: mockLogoutAccount,
    ...overrides,
  };
}

describe('passwordCheck verbatim comparison', () => {
  it('flags empty confirmation and compares verbatim including spaces and case', () => {
    expect(passwordCheck('secret123', '')).toBe('Please confirm your password.');
    expect(passwordCheck('secret123', 'secret123')).toBe('');
    expect(passwordCheck('secret123', 'secret123 ')).toBe('Passwords do not match.');
    expect(passwordCheck(' secret123', 'secret123')).toBe('Passwords do not match.');
    expect(passwordCheck('Secret123', 'secret123')).toBe('Passwords do not match.');
  });
});

describe('AuthPages password reveal and confirmation regressions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue(baseAuth());
  });

  it('LoginPage toggles password visibility independently, keeps current-password autocomplete, and has no confirmation field', async () => {
    mockLoginAccount.mockResolvedValueOnce(undefined);
    render(
      <MemoryRouter initialEntries={['/auth/login']}>
        <Routes>
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/app" element={<div>App Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const pw = screen.getByLabelText(/^Password/) as HTMLInputElement;
    expect(pw.type).toBe('password');
    expect(pw.getAttribute('autocomplete')).toBe('current-password');
    expect(screen.queryByLabelText(/Confirm password/i)).not.toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle.getAttribute('type')).toBe('button');
    expect(toggle.className).toContain('w-11');
    expect(toggle.className).toContain('h-11');
    fireEvent.click(toggle);
    expect(pw.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Email address/i), { target: { value: 'a@example.com' } });
    fireEvent.change(pw, { target: { value: 'pass1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(mockLoginAccount).toHaveBeenCalledTimes(1));
  });

  it('RegisterPage handles independent eye toggles, mismatch, spaces, edited original, blank submit, and submits exact 6 payload keys only', async () => {
    mockRegisterAccount.mockResolvedValueOnce(undefined);
    render(
      <MemoryRouter initialEntries={['/auth/register']}>
        <Routes>
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/verify-email" element={<div>Verify Email</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const name = screen.getByLabelText(/Full name/i);
    const email = screen.getByLabelText(/Email address/i);
    const pw = screen.getByLabelText(/^Password \(minimum 8 characters\)/i) as HTMLInputElement;
    const confirm = screen.getByLabelText(/^Confirm password/i) as HTMLInputElement;
    const terms = screen.getByRole('checkbox');

    expect(pw.type).toBe('password');
    expect(confirm.type).toBe('password');
    expect(pw.getAttribute('autocomplete')).toBe('new-password');
    expect(confirm.getAttribute('autocomplete')).toBe('new-password');

    // Toggle only first password field
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(pw.type).toBe('text');
    expect(confirm.type).toBe('password');

    // Toggle confirmation independently
    fireEvent.click(screen.getByRole('button', { name: 'Show password confirmation' }));
    expect(pw.type).toBe('text');
    expect(confirm.type).toBe('text');

    // Verify prominent policy links with visible exact draft versions
    const termsLink = screen.getByRole('link', { name: 'Terms of Service' });
    const privacyLink = screen.getByRole('link', { name: 'Privacy Policy' });
    expect(termsLink).toHaveAttribute('href', '/terms');
    expect(privacyLink).toHaveAttribute('href', '/privacy');
    expect(screen.getByText(`(${CURRENT_TERMS_VERSION})`, { exact: false })).toBeVisible();
    expect(screen.getByText(`(${CURRENT_PRIVACY_VERSION})`, { exact: false })).toBeVisible();
    expect(screen.getByText(/pending external legal review/i)).toBeVisible();

    // Fill basic fields with blank confirmation and submit -> blocked
    fireEvent.change(name, { target: { value: 'Test User' } });
    fireEvent.change(email, { target: { value: 'test@example.com' } });
    fireEvent.change(pw, { target: { value: 'StrongPass1!' } });
    fireEvent.click(terms);
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByText('Please confirm your password.')).toBeInTheDocument());
    expect(mockRegisterAccount).toHaveBeenCalledTimes(0);

    // Mismatched (leading/trailing space) -> immediate error & 0 service calls
    fireEvent.change(confirm, { target: { value: 'StrongPass1! ' } });
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    fireEvent.submit(confirm.closest('form')!);
    await waitFor(() => expect(mockRegisterAccount).toHaveBeenCalledTimes(0));

    // Short password that matches must NOT claim "Passwords match."
    fireEvent.change(pw, { target: { value: 'short' } });
    fireEvent.change(confirm, { target: { value: 'short' } });
    expect(screen.queryByText('Passwords match.')).not.toBeInTheDocument();

    // Valid matching paste
    fireEvent.change(pw, { target: { value: 'ValidPass99!' } });
    fireEvent.change(confirm, { target: { value: 'ValidPass99!' } });
    expect(screen.getByText('Passwords match.')).toBeInTheDocument();

    // Editing original after matching immediately shows mismatch
    fireEvent.change(pw, { target: { value: 'ValidPass99!x' } });
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();

    // Restore exact match, hide both, submit via Enter/button -> exactly 1 call with 6 keys only
    fireEvent.change(confirm, { target: { value: 'ValidPass99!x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide password confirmation' }));
    expect(pw.type).toBe('password');
    expect(confirm.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(mockRegisterAccount).toHaveBeenCalledTimes(1));
    const payload = mockRegisterAccount.mock.calls[0]![0] as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual([
      'acceptedTerms',
      'countryCode',
      'displayName',
      'email',
      'locale',
      'password',
    ]);
    expect(payload).not.toHaveProperty('confirmation');
  });

  it('RegisterPage renders persistence error and supports retry cleanly', async () => {
    const { RegistrationPersistenceError } = await import('@/services/authService');
    mockRegisterAccount.mockRejectedValueOnce(new RegistrationPersistenceError('Profile save failed. Retry.'));
    render(
      <MemoryRouter initialEntries={['/auth/register']}>
        <Routes>
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/verify-email" element={<div>Verify Email</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: 'Retry User' } });
    fireEvent.change(screen.getByLabelText(/Email address/i), { target: { value: 'retry@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Password \(minimum 8 characters\)/i), { target: { value: 'ValidPass123' } });
    fireEvent.change(screen.getByLabelText(/^Confirm password/i), { target: { value: 'ValidPass123' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByText('Profile save failed. Retry.')).toBeInTheDocument());

    mockRegisterAccount.mockResolvedValueOnce(undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(mockRegisterAccount).toHaveBeenCalledTimes(2));
  });

  it('RegisterPage incomplete-profile recovery omits password and confirmation, keeps read-only email, policy draft links, and awaits sign-out cleanly', async () => {
    mockUseAuth.mockReturnValue(
      baseAuth({
        firebaseUser: { uid: 'u-inc', email: 'inc@example.com', displayName: 'Inc User', emailVerified: false } as AuthContextValue['firebaseUser'],
        profile: null,
      }),
    );
    render(
      <MemoryRouter initialEntries={['/auth/register']}>
        <RegisterPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Finish your REBIRTH OS setup')).toBeInTheDocument();
    expect(screen.getByLabelText(/Authenticated email address/i)).toHaveAttribute('readonly');
    expect(screen.queryByLabelText(/^Password/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Confirm password/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByText(`(${CURRENT_TERMS_VERSION})`, { exact: false })).toBeVisible();
    expect(screen.getByText(`(${CURRENT_PRIVACY_VERSION})`, { exact: false })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Sign out/i }));
    await waitFor(() => expect(mockLogoutAccount).toHaveBeenCalledTimes(1));
  });

  it('ForgotPasswordPage has no confirmation field', () => {
    render(
      <MemoryRouter initialEntries={['/auth/forgot-password']}>
        <ForgotPasswordPage />
      </MemoryRouter>,
    );
    expect(screen.queryByLabelText(/Confirm password/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send recovery link' })).toBeInTheDocument();
  });
});
