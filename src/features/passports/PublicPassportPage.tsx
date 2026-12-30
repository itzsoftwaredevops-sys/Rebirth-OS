import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { AlertBanner, Badge, Card, EmptyState, LoadingState } from '@/components/ui/primitives';
import { getCategoryLabel } from '@/config/categories';
import { getPublicPassportByNumber } from '@/services/passportService';
import { VerificationBadge } from './PassportComponents';

export function PublicPassportPage() {
  const { passportNumber } = useParams<{ passportNumber: string }>();

  const query = useQuery({
    queryKey: ['public-passport', passportNumber],
    queryFn: () => getPublicPassportByNumber(passportNumber!),
    enabled: Boolean(passportNumber),
  });

  const passport = query.data;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        {query.isLoading ? (
          <LoadingState message="Resolving Digital Rebirth Passport..." />
        ) : query.isError ? (
          <AlertBanner tone="error" message="Unable to resolve this Digital Rebirth Passport." />
        ) : !passport ? (
          <EmptyState
            title="Public Passport Not Found"
            description="This passport identifier does not exist or is currently set to Private."
          />
        ) : (
          <div className="space-y-6">
            <Card>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-emerald-800">
                  {passport.passportNumber}
                </span>
                <VerificationBadge level={passport.verificationLevel} />
                <Badge tone="sky">{passport.currentStatus}</Badge>
              </div>
              <h1 className="mt-3 text-2xl font-semibold text-slate-900">
                {passport.resourceTitle}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {getCategoryLabel(passport.categoryId)} · {passport.manufacturer ?? 'Unspecified'} ·{' '}
                {passport.model ?? 'Unspecified'} · Condition: {passport.condition}
              </p>
              <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                Privacy Notice: Personal contact details, identity documents, and confidential
                transaction pricing are redacted from public passport views.
              </p>
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-slate-900">Sanitized Lifecycle History</h2>
              {passport.timelineNotice ? (
                <div className="mt-4">
                  <AlertBanner
                    tone={passport.timelineStatus === 'PARTIAL_FAILURE' ? 'error' : 'warning'}
                    title={
                      passport.timelineStatus === 'LEGACY_UNINDEXED'
                        ? 'Timeline awaiting migration index'
                        : 'Incomplete timeline'
                    }
                    message={passport.timelineNotice}
                  />
                </div>
              ) : null}
              {passport.timeline.length === 0 ? (
                <p className="mt-4 text-sm text-slate-600">
                  {passport.timelineNotice
                    ? 'No verified timeline events could be displayed right now.'
                    : 'No public custody events are currently indexed for this passport.'}
                </p>
              ) : (
                <ol className="mt-4 space-y-4 border-l-2 border-emerald-200 pl-4">
                  {passport.timeline.map((ev) => (
                    <li key={ev.id} className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {ev.eventType}
                        </span>
                        <VerificationBadge level={ev.verificationLevel} />
                        <span className="text-xs text-slate-500">{ev.timestamp}</span>
                      </div>
                      <p className="text-xs text-slate-600">Location: {ev.location}</p>
                      <p className="truncate font-mono text-[11px] text-slate-400">
                        Digest: {ev.eventHash}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
