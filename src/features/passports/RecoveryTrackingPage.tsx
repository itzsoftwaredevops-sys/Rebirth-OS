import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import { AlertBanner, Badge, Card, EmptyState, LoadingState } from '@/components/ui/primitives';
import { formatEnumLabel } from '@/domain/displayLabels';
import { useAuth } from '@/features/auth/AuthContext';
import { listPassports } from '@/services/passportService';
import { VerificationBadge } from './PassportComponents';

const ACTIVE_RECOVERY_STATES = new Set(['MATCHED', 'COLLECTED', 'IN_PROCESSING', 'DISPUTED']);

export function RecoveryTrackingPage() {
  const { firebaseUser, activeOrgId } = useAuth();

  const query = useQuery({
    queryKey: ['passports-recovery', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listPassports({
        ownerUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const activeRecoveries = (query.data ?? []).filter((p) =>
    ACTIVE_RECOVERY_STATES.has(p.currentStatus),
  );

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Recovery Tracking</h1>
          <p className="mt-1 text-sm text-slate-600">
            Active passports currently in Matched, Collected, In Processing, or Disputed stages.
          </p>
        </div>

        {query.isLoading ? (
          <LoadingState message="Loading active recoveries..." />
        ) : query.isError ? (
          <AlertBanner tone="error" message="Could not load recovery tracking records." />
        ) : activeRecoveries.length === 0 ? (
          <EmptyState
            title="No active recoveries in transit or processing"
            description="Once a resource passport moves to MATCHED, COLLECTED, or IN_PROCESSING, track handovers and recovery confirmation here."
            action={
              <Link
                to="/app/passports"
                className="inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
              >
                View All Passports
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {activeRecoveries.map((p) => (
              <Link key={p.id} to={`/app/passports/${p.id}`} className="block">
                <Card className="flex flex-wrap items-center justify-between gap-3 hover:border-emerald-300">
                  <div>
                    <p className="font-mono text-xs font-semibold text-emerald-800">
                      {p.passportNumber}
                    </p>
                    <h2 className="mt-1 text-sm font-semibold text-slate-900">{p.resourceTitle}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={p.currentStatus === 'DISPUTED' ? 'rose' : 'sky'}>
                      {formatEnumLabel(p.currentStatus)}
                    </Badge>
                    <VerificationBadge level={p.verificationLevel} />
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
