import { REGISTRATION_PAUSED } from '@/config/registration';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button, Card, LoadingState } from '@/components/ui/primitives';
import { useAuth } from './AuthContext';

function GuardStatusCard({
  tone,
  title,
  message,
  actions,
}: {
  tone: 'rose' | 'amber';
  title: string;
  message: string;
  actions: ReactNode;
}) {
  const borderClass = tone === 'rose' ? 'border-rose-200' : 'border-amber-200';
  const iconClass = tone === 'rose' ? 'text-rose-700' : 'text-amber-700';

  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6 sm:py-20">
      <Card className={`${borderClass} p-6 sm:p-7`}>
        <div role="alert" className="space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-emerald-950 uppercase">
              <img
                src="/brand/rebirth-os-icon.webp"
                alt="REBIRTH OS"
                width={256}
                height={256}
                className="h-6 w-6 object-contain"
              />
              REBIRTH OS
            </span>
            <ShieldAlert className={`h-5 w-5 shrink-0 ${iconClass}`} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
            <p className="text-sm leading-relaxed text-slate-600">{message}</p>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">{actions}</div>
        </div>
      </Card>
    </div>
  );
}

export function AuthGuard({ children }: { children: ReactNode }) {
  const {
    firebaseUser,
    profile,
    isSuspended,
    isDeletionRequested,
    loading,
    sessionError,
    refreshSession,
    signOut,
  } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-6 py-16">
        <LoadingState message="Verifying your session..." />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/auth/login" state={{ from: location.pathname }} replace />;
  }

  if (isSuspended) {
    return (
      <GuardStatusCard
        tone="rose"
        title="Account Suspended"
        message="Your account is currently suspended and cannot perform protected actions. Contact REBIRTH OS support if you believe this is in error."
        actions={
          <Button variant="outline" onClick={() => void signOut()}>
            Sign out
          </Button>
        }
      />
    );
  }

  if (isDeletionRequested) {
    return (
      <GuardStatusCard
        tone="amber"
        title="Account Deletion Pending"
        message="Your account is scheduled for deletion and protected workspace actions are disabled. Contact REBIRTH OS support if you need to restore access."
        actions={
          <Button variant="outline" onClick={() => void signOut()}>
            Sign out
          </Button>
        }
      />
    );
  }

  if (!profile) {
    return (
      <GuardStatusCard
        tone="amber"
        title="Profile Unavailable"
        message={
          REGISTRATION_PAUSED
            ? 'We could not load your profile. Retry to check for an existing profile, or sign out. New profile setup is paused.'
            : sessionError ??
              'Your authentication session exists, but your Firestore profile and policy acceptance record were not completed.'
        }
        actions={
          <>
            <Button onClick={() => void refreshSession()}>Retry</Button>
            {!REGISTRATION_PAUSED && (
              <Link
                to="/auth/register"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Complete Registration &amp; Accept Terms
              </Link>
            )}
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          </>
        }
      />
    );
  }

  return <>{children}</>;
}

export function AdminGuard({ children }: { children: ReactNode }) {
  const { firebaseUser, isPlatformAdmin, isSuspended, isDeletionRequested, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-6 py-16">
        <LoadingState message="Checking administrative permissions..." />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/auth/login" state={{ from: location.pathname }} replace />;
  }

  if (isSuspended || isDeletionRequested || !isPlatformAdmin) {
    return (
      <GuardStatusCard
        tone="amber"
        title="Access Restricted"
        message="This administrative area is restricted to authorized platform administrators. All permissions are enforced at the database level."
        actions={
          <Link
            to="/app"
            className="inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Return to Dashboard
          </Link>
        }
      />
    );
  }

  return <>{children}</>;
}
