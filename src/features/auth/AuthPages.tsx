import { REGISTRATION_PAUSED } from '@/config/registration';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertBanner,
  Button,
  Card,
  FieldError,
  FieldLabel,
  Input,
  Select,
} from '@/components/ui/primitives';
import { COUNTRY_CONFIGURATIONS } from '@/config/countries';
import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '@/config/policies';
import {
  RegistrationPersistenceError,
  loginAccount,
  logoutAccount,
  registerAccount,
  requestPasswordReset,
  resendVerificationEmail,
  sanitizeAuthError,
} from '@/services/authService';
import {
  completeIncompleteRegistrationSchema,
  loginSchema,
  registerAccountSchema,
  type CompleteIncompleteRegistrationInput,
  type LoginInput,
  type RegisterAccountInput,
} from '@/validation/schemas';
import { useAuth } from './AuthContext';
import { PasswordField } from './PasswordField';
import { passwordCheck } from './passwordCheck';

function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <Link to="/" className="mb-6 inline-flex items-center">
        <img
          src="/brand/rebirth-os-logo-compact.webp"
          alt="REBIRTH OS"
          width={872}
          height={366}
          className="block h-12 w-auto"
        />
      </Link>
      <Card className="w-full max-w-md">
        <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </Card>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const from = (location.state as { from?: string } | null)?.from || '/app';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginInput) => {
    setErrorMessage(null);
    try {
      await loginAccount(data);
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMessage(sanitizeAuthError(err));
    }
  };

  return (
    <AuthFrame title="Sign in to REBIRTH OS" subtitle="Access your circular resource workspace.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {errorMessage && <AlertBanner tone="error" message={errorMessage} />}

        <div>
          <FieldLabel htmlFor="login-email" required>
            Email address
          </FieldLabel>
          <Input id="login-email" type="email" autoComplete="email" {...register('email')} />
          <FieldError message={errors.email?.message} />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="login-password" required>
              Password
            </FieldLabel>
            <Link
              to="/auth/forgot-password"
              className="mb-1.5 text-xs font-medium text-emerald-800 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordField
            label="password"
            id="login-password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            aria-describedby="login-password-error"
            {...register('password')}
          />
          <div id="login-password-error">
            <FieldError message={errors.password?.message} />
          </div>
        </div>

        <Button type="submit" loading={isSubmitting} className="w-full">
          Sign in
        </Button>

        <p className="text-center text-sm text-slate-600">
          {REGISTRATION_PAUSED ? 'New accounts are paused.' : 'New to REBIRTH OS?'}{' '}
          <Link to="/auth/register" className="font-medium text-emerald-800 hover:underline">
            {REGISTRATION_PAUSED ? 'Learn more' : 'Create an account'}
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}

export function RegisterPage() {
  return REGISTRATION_PAUSED ? <RegistrationNotice /> : <RegistrationForm />;
}

function RegistrationNotice() {
  const { firebaseUser } = useAuth();
  // AuthGuard handles suspended, missing and deletion-pending profiles on /app.
  if (firebaseUser) return <Navigate to="/app" replace />;

  return (
    <AuthFrame
      title="Registration is paused"
      subtitle="New accounts are temporarily unavailable. You can still sign in with an existing account."
    >
      <div className="space-y-4 text-center text-sm">
        <Link
          to="/auth/login"
          className="flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-4 font-medium text-white hover:bg-emerald-700"
        >
          Sign in
        </Link>
        <Link to="/auth/forgot-password" className="block text-emerald-800 hover:underline">
          Reset your password
        </Link>
        <Link to="/" className="block text-slate-600 hover:underline">
          Back to home
        </Link>
      </div>
    </AuthFrame>
  );
}

function RegistrationForm() {
  const navigate = useNavigate();
  const { firebaseUser, profile, refreshSession } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [checked, setChecked] = useState(false);
  const incompleteSession = Boolean(firebaseUser && !profile);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<RegisterAccountInput>({
    resolver: zodResolver(registerAccountSchema),
    defaultValues: {
      displayName: firebaseUser?.displayName ?? '',
      email: firebaseUser?.email ?? '',
      countryCode: 'NG',
      locale: 'en-NG',
    },
  });

  const recoveryForm = useForm<CompleteIncompleteRegistrationInput>({
    resolver: zodResolver(completeIncompleteRegistrationSchema),
    defaultValues: {
      displayName: firebaseUser?.displayName ?? '',
      email: firebaseUser?.email ?? '',
      countryCode: 'NG',
      locale: 'en-NG',
    },
  });

  const password = watch('password') ?? '';
  const matchMessage = passwordCheck(password, confirmation);
  const confirmInvalid = Boolean(matchMessage) && (checked || isSubmitted || confirmation.length > 0);

  const onSubmit = async (data: RegisterAccountInput | CompleteIncompleteRegistrationInput) => {
    if (!incompleteSession && 'password' in data && passwordCheck(data.password, confirmation)) {
      setChecked(true);
      document.getElementById('reg-confirm')?.focus();
      return;
    }
    setErrorMessage(null);
    try {
      await registerAccount(data);
      await refreshSession();
      navigate('/auth/verify-email', { replace: true });
    } catch (err) {
      if (err instanceof RegistrationPersistenceError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(sanitizeAuthError(err));
      }
    }
  };

  if (incompleteSession && firebaseUser?.email) {
    return (
      <AuthFrame
        title="Finish your REBIRTH OS setup"
        subtitle="Your sign-in session is active; save your profile and accept the current policies to unlock your workspace."
      >
        <form onSubmit={recoveryForm.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {!errorMessage ? (
            <AlertBanner
              tone="warning"
              message="Your Firebase Authentication account already exists, but saving your Firestore profile and policy acceptance did not complete. No password is needed to finish setup."
            />
          ) : null}
          {errorMessage && <AlertBanner tone="error" message={errorMessage} />}

          <div>
            <FieldLabel htmlFor="rec-name" required>
              Full name
            </FieldLabel>
            <Input id="rec-name" autoComplete="name" {...recoveryForm.register('displayName')} />
            <FieldError message={recoveryForm.formState.errors.displayName?.message} />
          </div>

          <div>
            <FieldLabel htmlFor="rec-email" required>
              Authenticated email address
            </FieldLabel>
            <Input
              id="rec-email"
              type="email"
              readOnly
              className="bg-slate-100 text-slate-600"
              {...recoveryForm.register('email')}
            />
            <FieldError message={recoveryForm.formState.errors.email?.message} />
          </div>

          <div>
            <FieldLabel htmlFor="rec-country" required>
              Country
            </FieldLabel>
            <Select id="rec-country" {...recoveryForm.register('countryCode')}>
              {COUNTRY_CONFIGURATIONS.map((c) => (
                <option key={c.countryCode} value={c.countryCode}>
                  {c.name} ({c.currencyCode})
                </option>
              ))}
            </Select>
            <FieldError message={recoveryForm.formState.errors.countryCode?.message} />
          </div>

          <label className="flex items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              aria-describedby="rec-policy-versions"
              className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
              {...recoveryForm.register('acceptedTerms')}
            />
            <span>
              I accept the{' '}
              <Link
                to="/terms"
                className="font-semibold text-emerald-800 underline decoration-emerald-700/50 underline-offset-2 hover:text-emerald-950"
              >
                Terms of Service
              </Link>{' '}
              <span className="text-xs text-slate-500">({CURRENT_TERMS_VERSION})</span> and{' '}
              <Link
                to="/privacy"
                className="font-semibold text-emerald-800 underline decoration-emerald-700/50 underline-offset-2 hover:text-emerald-950"
              >
                Privacy Policy
              </Link>{' '}
              <span className="text-xs text-slate-500">({CURRENT_PRIVACY_VERSION})</span>.
              <span id="rec-policy-versions" className="mt-0.5 block text-xs text-slate-500">
                Draft versions pending external legal review.
              </span>
            </span>
          </label>
          <FieldError message={recoveryForm.formState.errors.acceptedTerms?.message} />

          <Button type="submit" loading={recoveryForm.formState.isSubmitting} className="w-full">
            Complete registration &amp; accept policies
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => void logoutAccount().then(() => setErrorMessage(null))}
          >
            Sign out &amp; use a different account
          </Button>
        </form>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Create your REBIRTH OS account"
      subtitle="Free community accounts for individuals; create an organisation after sign-in."
    >
      <form
        onSubmit={handleSubmit(onSubmit, () => setChecked(true))}
        className="space-y-4"
        noValidate
      >
        {incompleteSession && !errorMessage ? (
          <AlertBanner
            tone="warning"
            message="Your authentication sign-in is active, but your profile and policy acceptance have not been saved yet. Confirm the Terms and Privacy Policy below to finish registration."
          />
        ) : null}
        {errorMessage && <AlertBanner tone="error" message={errorMessage} />}

        <div>
          <FieldLabel htmlFor="reg-name" required>
            Full name
          </FieldLabel>
          <Input id="reg-name" autoComplete="name" {...register('displayName')} />
          <FieldError message={errors.displayName?.message} />
        </div>

        <div>
          <FieldLabel htmlFor="reg-email" required>
            Email address
          </FieldLabel>
          <Input id="reg-email" type="email" autoComplete="email" {...register('email')} />
          <FieldError message={errors.email?.message} />
        </div>

        <div>
          <FieldLabel htmlFor="reg-password" required>
            Password (minimum 8 characters)
          </FieldLabel>
          <PasswordField
            label="password"
            id="reg-password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            aria-describedby="reg-password-error"
            {...register('password')}
          />
          <div id="reg-password-error">
            <FieldError message={errors.password?.message} />
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="reg-confirm" required>
            Confirm password
          </FieldLabel>
          <PasswordField
            label="password confirmation"
            id="reg-confirm"
            autoComplete="new-password"
            required
            value={confirmation}
            aria-invalid={confirmInvalid}
            aria-describedby="reg-match"
            onChange={(e) => setConfirmation(e.currentTarget.value)}
            onBlur={() => setChecked(true)}
          />
          <p
            id="reg-match"
            role="status"
            aria-live="polite"
            className={
              confirmInvalid
                ? 'mt-1 min-h-5 text-sm text-rose-700'
                : 'mt-1 min-h-5 text-sm text-emerald-800'
            }
          >
            {confirmInvalid
              ? matchMessage
              : confirmation && !errors.password && password.length >= 8 && password.length <= 128
                ? 'Passwords match.'
                : ''}
          </p>
        </div>

        <div>
          <FieldLabel htmlFor="reg-country" required>
            Country
          </FieldLabel>
          <Select id="reg-country" {...register('countryCode')}>
            {COUNTRY_CONFIGURATIONS.map((c) => (
              <option key={c.countryCode} value={c.countryCode}>
                {c.name} ({c.currencyCode})
              </option>
            ))}
          </Select>
          <FieldError message={errors.countryCode?.message} />
        </div>

        <label className="flex items-start gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            aria-describedby="reg-policy-versions"
            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
            {...register('acceptedTerms')}
          />
          <span>
            I accept the{' '}
            <Link
              to="/terms"
              className="font-semibold text-emerald-800 underline decoration-emerald-700/50 underline-offset-2 hover:text-emerald-950"
            >
              Terms of Service
            </Link>{' '}
            <span className="text-xs text-slate-500">({CURRENT_TERMS_VERSION})</span> and{' '}
            <Link
              to="/privacy"
              className="font-semibold text-emerald-800 underline decoration-emerald-700/50 underline-offset-2 hover:text-emerald-950"
            >
              Privacy Policy
            </Link>{' '}
            <span className="text-xs text-slate-500">({CURRENT_PRIVACY_VERSION})</span>.
            <span id="reg-policy-versions" className="mt-0.5 block text-xs text-slate-500">
              Draft versions pending external legal review.
            </span>
          </span>
        </label>
        <FieldError message={errors.acceptedTerms?.message} />

        <Button type="submit" loading={isSubmitting} className="w-full">
          Create account
        </Button>

        <p className="text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/auth/login" className="font-medium text-emerald-800 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await requestPasswordReset(email);
    } catch {
      // Intentionally swallow to prevent email enumeration
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  };

  return (
    <AuthFrame
      title="Reset your password"
      subtitle="Enter your email address to receive a password recovery link."
    >
      {submitted ? (
        <div className="space-y-4">
          <AlertBanner
            tone="success"
            message="If an account matches that email address, a password reset link has been sent."
          />
          <Link
            to="/auth/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-emerald-800 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Back to Sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="reset-email" required>
              Email address
            </FieldLabel>
            <Input
              id="reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" loading={loading} className="w-full">
            Send recovery link
          </Button>
          <p className="text-center text-sm">
            <Link to="/auth/login" className="font-medium text-emerald-800 hover:underline">
              Return to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthFrame>
  );
}

export function VerifyEmailPage() {
  const { firebaseUser } = useAuth();
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  const handleResend = async () => {
    setSending(true);
    setStatus(null);
    try {
      await resendVerificationEmail();
      setStatus({ tone: 'success', text: 'Verification email requested. Check your inbox and spam folder.' });
    } catch {
      setStatus({ tone: 'error', text: 'Could not send verification email. Please try again shortly.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthFrame
      title="Verify your email address"
      subtitle="Confirming your email strengthens account and organisation security."
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {firebaseUser?.emailVerified
            ? 'Your email address is verified.'
            : firebaseUser
              ? 'Check your inbox and spam folder. If no link arrives, request another below.'
              : 'Sign in to check your verification status.'}
        </p>
        {status && <AlertBanner tone={status.tone} message={status.text} />}
        {firebaseUser && !firebaseUser.emailVerified && (
          <Button variant="outline" loading={sending} onClick={handleResend} className="w-full">
            Resend verification email
          </Button>
        )}
        <Link
          to={firebaseUser ? '/app' : '/auth/login'}
          className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-emerald-800 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {firebaseUser ? 'Continue to Dashboard' : 'Sign in'}
        </Link>
      </div>
    </AuthFrame>
  );
}
