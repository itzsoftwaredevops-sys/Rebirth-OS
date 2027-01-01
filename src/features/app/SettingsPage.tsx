import { useState } from 'react';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Button,
  Card,
  FieldLabel,
  Input,
  Select,
} from '@/components/ui/primitives';
import { COUNTRY_CONFIGURATIONS } from '@/config/countries';
import { useAuth } from '@/features/auth/AuthContext';
import {
  requestAccountDeletion,
  requestPasswordReset,
  updateUserProfile,
} from '@/services/authService';

export function SettingsPage() {
  const { firebaseUser, profile, refreshSession } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [countryCode, setCountryCode] = useState(profile?.countryCode ?? 'NG');
  const [locale, setLocale] = useState(profile?.locale ?? 'en-NG');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [requestingDeletion, setRequestingDeletion] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    setFeedback(null);
    try {
      await updateUserProfile(firebaseUser.uid, { displayName, countryCode, locale });
      await refreshSession();
      setFeedback({ tone: 'success', text: 'Profile settings updated.' });
    } catch {
      setFeedback({ tone: 'error', text: 'Failed to update profile settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!firebaseUser?.email) return;
    try {
      await requestPasswordReset(firebaseUser.email);
      setFeedback({ tone: 'success', text: 'Password reset link sent to your email address.' });
    } catch {
      setFeedback({ tone: 'error', text: 'Could not send password reset email right now.' });
    }
  };

  const handleDeletionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !confirmed || requestingDeletion) return;
    setRequestingDeletion(true);
    setFeedback(null);
    try {
      await requestAccountDeletion(firebaseUser.uid);
      setConfirmed(false);
      setFeedback({ tone: 'success', text: 'Your request is pending review.' });
      try {
        await refreshSession();
      } catch {
        setFeedback({ tone: 'success', text: 'Request recorded. Reload to see its status.' });
      }
    } catch {
      setFeedback({
        tone: 'error',
        text: 'We could not confirm your request. Check your connection and try again.',
      });
    } finally {
      setRequestingDeletion(false);
    }
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Account Settings</h1>

        {feedback && <AlertBanner tone={feedback.tone} message={feedback.text} />}

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Profile & Regional Preferences</h2>
          <form onSubmit={handleSaveProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="set-name" required>Display Name</FieldLabel>
              <Input
                id="set-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="set-country" required>Country</FieldLabel>
              <Select
                id="set-country"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
              >
                {COUNTRY_CONFIGURATIONS.map((c) => (
                  <option key={c.countryCode} value={c.countryCode}>
                    {c.name} ({c.currencyCode})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="set-locale">Locale</FieldLabel>
              <Input id="set-locale" value={locale} onChange={(e) => setLocale(e.target.value)} />
            </div>
            <div className="sm:col-span-2 flex flex-wrap gap-3">
              <Button type="submit" loading={saving}>Save Changes</Button>
              <Button type="button" variant="outline" onClick={() => void handlePasswordReset()}>
                Send Password Reset Email
              </Button>
            </div>
          </form>
        </Card>

        <Card className="border-rose-200">
          <h2 className="text-base font-semibold text-rose-900">Account Deletion Workflow</h2>
          <p className="mt-1 text-sm text-slate-600">
            This sends a request for manual review and blocks workspace access. It does not
            immediately erase your data. The audit record includes your account ID.
          </p>
          <form onSubmit={handleDeletionRequest} className="mt-4 space-y-3">
            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-1"
                required
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              I understand that I will lose workspace access when I submit this request.
            </label>
            <Button type="submit" variant="danger" disabled={!confirmed} loading={requestingDeletion}>
              Request Account Deletion
            </Button>
          </form>
        </Card>
      </div>
    </AppShellLayout>
  );
}
