import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button, Card, LoadingState } from '@/components/ui/primitives';
import { useAuth } from './AuthContext';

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
      <div className="mx-auto max-w-xl px-6 py-20">
        <LoadingState message="Verifying your session..." />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/auth/login" state={{ from: location.pathname }} replace />;
  }

  if (isSuspended) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20">
        <Card className="border-rose-200 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-700" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-semibold text-slate-900">Account Suspended</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account is currently suspended and cannot perform protected actions. Contact
            REBIRTH OS support if you believe this is in error.
          </p>
          <div className="mt-6 flex justify-center">
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (isDeletionRequested) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20">
        <Card className="border-amber-200 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-700" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-semibold text-slate-900">Account Deletion Pending</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account is scheduled for deletion and protected workspace actions are disabled.
            Contact REBIRTH OS support if you need to restore access.
          </p>
          <div className="mt-6 flex justify-center">
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20">
        <Card className="border-amber-200 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-700" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-semibold text-slate-900">Profile Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">
            {sessionError ??
              'Your account profile record could not be loaded. Retry or sign out and register again.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={() => void refreshSession()}>Retry</Button>
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

export function AdminGuard({ children }: { children: ReactNode }) {
  const { firebaseUser, isPlatformAdmin, isSuspended, isDeletionRequested, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20">
        <LoadingState message="Checking administrative permissions..." />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/auth/login" state={{ from: location.pathname }} replace />;
  }

  if (isSuspended || isDeletionRequested || !isPlatformAdmin) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20">
        <Card className="border-amber-200 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-700" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-semibold text-slate-900">Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-600">
            This administrative area is restricted to authorized platform administrators. All
            permissions are enforced at the database level.
          </p>
          <div className="mt-6 flex justify-center">
            <a
              href="/app"
              className="inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Return to Dashboard
            </a>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
