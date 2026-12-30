import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QrCode } from 'lucide-react';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Card,
  EmptyState,
  Input,
  LoadingState,
} from '@/components/ui/primitives';
import { formatEnumLabel } from '@/domain/displayLabels';
import { useAuth } from '@/features/auth/AuthContext';
import { listPassports } from '@/services/passportService';
import { VerificationBadge } from './PassportComponents';

export function PassportsListPage() {
  const { firebaseUser, activeOrgId } = useAuth();
  const [search, setSearch] = useState('');

  const query = useQuery({
    queryKey: ['passports', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listPassports({
        ownerUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const filtered = (query.data ?? []).filter((p) =>
    `${p.passportNumber} ${p.resourceTitle} ${p.currentStatus}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Digital Rebirth Passports</h1>
            <p className="mt-1 text-sm text-slate-600">
              Globally unique lifecycle records with QR resolution and tamper-evident custody logs.
            </p>
          </div>
          <Link
            to="/app/resources"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            Issue from Resource
          </Link>
        </div>

        <Input
          placeholder="Search by Passport ID (e.g., REB-NG-...) or resource name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {query.isLoading ? (
          <LoadingState message="Loading Digital Rebirth Passports..." />
        ) : query.isError ? (
          <AlertBanner tone="error" message="Unable to load Digital Rebirth Passports." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No Digital Rebirth Passports issued yet"
            description="Open any registered resource and select Issue Digital Rebirth Passport to generate a traceable DRP and QR code."
            action={
              <Link
                to="/app/resources/new"
                className="inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Register a Resource
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((passport) => (
              <Link key={passport.id} to={`/app/passports/${passport.id}`} className="block">
                <Card className="h-full transition-colors hover:border-emerald-300">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-emerald-800">
                      {passport.passportNumber}
                    </span>
                    <VerificationBadge level={passport.verificationLevel} />
                  </div>
                  <h2 className="mt-2 text-sm font-semibold text-slate-900">
                    {passport.resourceTitle}
                  </h2>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge tone="sky">{formatEnumLabel(passport.currentStatus)}</Badge>
                    <Badge tone="neutral">{formatEnumLabel(passport.publicVisibility)}</Badge>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShellLayout>
  );
}
