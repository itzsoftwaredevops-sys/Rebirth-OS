import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QrCode } from 'lucide-react';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
} from '@/components/ui/primitives';
import { getCategoryLabel } from '@/config/categories';
import { RESOURCE_LIFECYCLE_TRANSITIONS } from '@/domain/lifecycle';
import type { ResourceLifecycleStatus } from '@/domain/types';
import { useAuth } from '@/features/auth/AuthContext';
import { issuePassportForResource } from '@/services/passportService';
import { getResourceById, transitionResourceStatus } from '@/services/resourceService';

export function ResourceDetailPage() {
  const { resourceId } = useParams<{ resourceId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { firebaseUser } = useAuth();
  const [issuing, setIssuing] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['resource', resourceId],
    queryFn: () => getResourceById(resourceId!),
    enabled: Boolean(resourceId),
  });

  const resource = query.data;

  const handleIssuePassport = async () => {
    if (!resource || !firebaseUser) return;
    setIssuing(true);
    setFeedback(null);
    try {
      const passport = await issuePassportForResource(resource, firebaseUser.uid);
      navigate(`/app/passports/${passport.id}`);
    } catch {
      setFeedback({ tone: 'error', text: 'Failed to issue Digital Rebirth Passport.' });
    } finally {
      setIssuing(false);
    }
  };

  const handleTransition = async (next: ResourceLifecycleStatus) => {
    if (!resource || !firebaseUser) return;
    setTransitioning(true);
    setFeedback(null);
    try {
      await transitionResourceStatus(resource, next, firebaseUser.uid);
      await queryClient.invalidateQueries({ queryKey: ['resource', resourceId] });
      setFeedback({ tone: 'success', text: `Lifecycle status updated to ${next}.` });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Status transition failed.',
      });
    } finally {
      setTransitioning(false);
    }
  };

  return (
    <AppShellLayout>
      {query.isLoading ? (
        <LoadingState message="Loading resource details..." />
      ) : query.isError ? (
        <AlertBanner tone="error" message="Could not load resource details." />
      ) : !resource ? (
        <EmptyState
          title="Resource not found"
          description="This resource does not exist or you do not have permission to view it."
          action={
            <Link to="/app/resources" className="text-sm font-medium text-emerald-800 hover:underline">
              Back to My Resources
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone="sky">{resource.lifecycleStatus}</Badge>
                <Badge tone={resource.condition === 'HAZARDOUS_DAMAGED' ? 'rose' : 'neutral'}>
                  {resource.condition}
                </Badge>
              </div>
              <h1 className="mt-2 text-2xl font-semibold text-slate-900">{resource.title}</h1>
              <p className="mt-1 text-sm text-slate-600">
                {getCategoryLabel(resource.categoryId)} · {resource.city}, {resource.region},{' '}
                {resource.countryCode}
              </p>
            </div>
            <Button onClick={handleIssuePassport} loading={issuing}>
              <QrCode className="h-4 w-4" aria-hidden="true" />
              Issue Digital Rebirth Passport
            </Button>
          </div>

          {feedback && <AlertBanner tone={feedback.tone} message={feedback.text} />}

          <Card>
            <h2 className="text-base font-semibold text-slate-900">Resource Metadata</h2>
            <p className="mt-2 text-sm text-slate-700">{resource.description}</p>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500">Manufacturer / Model</dt>
                <dd className="font-medium text-slate-900">
                  {resource.manufacturer ?? 'Unknown'} / {resource.model ?? 'Unknown'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Quantity & Est. Weight</dt>
                <dd className="font-medium text-slate-900">
                  {resource.quantity} unit(s) ·{' '}
                  {resource.estimatedWeightGrams ? `${resource.estimatedWeightGrams} g` : 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Desired Recovery</dt>
                <dd className="font-medium text-slate-900">{resource.recoveryPreference}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-slate-900">Validated Lifecycle Transitions</h2>
            <p className="mt-1 text-xs text-slate-500">
              Only valid state-machine transitions from <strong>{resource.lifecycleStatus}</strong>{' '}
              are permitted.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {RESOURCE_LIFECYCLE_TRANSITIONS[resource.lifecycleStatus].length === 0 ? (
                <p className="text-sm text-slate-500">This resource is in a terminal state.</p>
              ) : (
                RESOURCE_LIFECYCLE_TRANSITIONS[resource.lifecycleStatus].map((next) => (
                  <Button
                    key={next}
                    variant="outline"
                    size="sm"
                    disabled={transitioning}
                    onClick={() => void handleTransition(next)}
                  >
                    Move to {next}
                  </Button>
                ))
              )}
            </div>
          </Card>
        </div>
      )}
    </AppShellLayout>
  );
}
