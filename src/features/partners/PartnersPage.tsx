import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  LoadingState,
  Select,
} from '@/components/ui/primitives';
import { EEE_CATEGORIES } from '@/config/categories';
import { rankRecoveryPartners } from '@/domain/matching';
import { isOrgAdminRole } from '@/domain/roles';
import type { RecoveryPartnerProfile } from '@/domain/types';
import { useAuth } from '@/features/auth/AuthContext';
import { listVerifiedPartners, submitPartnerApplication } from '@/services/partnerService';
import { listResources } from '@/services/resourceService';

export function PartnersPage() {
  const { firebaseUser, activeOrgId, activeMembership } = useAuth();
  const [selectedResourceId, setSelectedResourceId] = useState('');
  const [partnerType, setPartnerType] =
    useState<RecoveryPartnerProfile['partnerType']>('REPAIR_TECHNICIAN');
  const [regionsText, setRegionsText] = useState('Lagos');
  const [handlesHazardous, setHandlesHazardous] = useState(false);
  const [permitReference, setPermitReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const partnersQuery = useQuery({
    queryKey: ['verified-partners'],
    queryFn: () => listVerifiedPartners(),
  });

  const resourcesQuery = useQuery({
    queryKey: ['resources', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listResources({
        ownerUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const selectedResource = (resourcesQuery.data ?? []).find((r) => r.id === selectedResourceId);
  const rankedMatches = selectedResource
    ? rankRecoveryPartners(
        {
          categoryId: selectedResource.categoryId,
          condition: selectedResource.condition,
          countryCode: selectedResource.countryCode,
          region: selectedResource.region,
          recoveryPreference: selectedResource.recoveryPreference,
        },
        partnersQuery.data ?? [],
      )
    : [];

  const canApply = Boolean(activeMembership && isOrgAdminRole(activeMembership.membership.role));

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !activeMembership) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await submitPartnerApplication({
        actorUid: firebaseUser.uid,
        organisationId: activeMembership.organisation.id,
        organisationName: activeMembership.organisation.name,
        partnerType,
        capabilities: EEE_CATEGORIES.map((c) => c.id),
        handlesHazardous,
        serviceRegions: regionsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        countryCode: activeMembership.organisation.countryCode,
        permitReference: permitReference.trim() || null,
      });
      setFeedback({
        tone: 'success',
        text: 'Partner verification application submitted (PENDING admin approval).',
      });
    } catch {
      setFeedback({ tone: 'error', text: 'Could not submit partner application.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Recovery Partners & Matching</h1>
          <p className="mt-1 text-sm text-slate-600">
            Transparent partner scoring based on verification status, hazardous safety eligibility,
            category compatibility, proximity, and recovery specialisation.
          </p>
        </div>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Match Partners for a Resource</h2>
          <div className="mt-3">
            <FieldLabel htmlFor="match-res">Select Resource</FieldLabel>
            <Select
              id="match-res"
              value={selectedResourceId}
              onChange={(e) => setSelectedResourceId(e.target.value)}
            >
              <option value="">-- Choose a registered resource --</option>
              {(resourcesQuery.data ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({r.condition} · {r.region}, {r.countryCode})
                </option>
              ))}
            </Select>
          </div>

          {selectedResource && (
            <div className="mt-4 space-y-3">
              {rankedMatches.length === 0 ? (
                <EmptyState
                  title="No verified partners available yet"
                  description="Once platform administrators verify recovery partners, ranked matches with clear score explanations will appear here."
                />
              ) : (
                rankedMatches.map((match) => (
                  <div
                    key={match.partner.id}
                    className="rounded-lg border border-slate-200 p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {match.partner.organisationName}
                      </span>
                      {match.eligible ? (
                        <Badge tone="emerald">Match Score: {match.score}/100</Badge>
                      ) : (
                        <Badge tone="rose">Ineligible</Badge>
                      )}
                    </div>
                    {match.disqualificationReason ? (
                      <p className="mt-1 text-xs text-rose-700">{match.disqualificationReason}</p>
                    ) : (
                      <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">
                        {match.reasons.map((r) => <li key={r}>{r}</li>)}
                      </ul>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Verified Recovery Partners</h2>
          <div className="mt-4">
            {partnersQuery.isLoading ? (
              <LoadingState message="Loading verified partners..." />
            ) : !partnersQuery.data?.length ? (
              <EmptyState
                title="No verified recovery partners listed yet"
                description="Verified repairers, refurbishers, and NESREA-licensed recyclers appear here after platform administrator approval."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {partnersQuery.data.map((p) => (
                  <div key={p.id} className="rounded-lg border border-slate-200 p-4 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{p.organisationName}</span>
                      <Badge tone="emerald">{p.partnerType}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Regions: {p.serviceRegions.join(', ')} ({p.countryCode})
                    </p>
                    {p.handlesHazardous && (
                      <div className="mt-2">
                        <Badge tone="sky">Hazardous WEEE Authorised</Badge>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {canApply && (
          <Card>
            <h2 className="text-base font-semibold text-slate-900">
              Apply as a Verified Recovery Partner
            </h2>
            <form onSubmit={handleApply} className="mt-4 grid gap-4 sm:grid-cols-2">
              {feedback && (
                <div className="sm:col-span-2">
                  <AlertBanner tone={feedback.tone} message={feedback.text} />
                </div>
              )}
              <div>
                <FieldLabel htmlFor="partner-type">Partner Type</FieldLabel>
                <Select
                  id="partner-type"
                  value={partnerType}
                  onChange={(e) =>
                    setPartnerType(e.target.value as RecoveryPartnerProfile['partnerType'])
                  }
                >
                  <option value="REPAIR_TECHNICIAN">Repair Technician / Workshop</option>
                  <option value="REFURBISHER">Refurbishment Business</option>
                  <option value="RECOVERY_PARTNER">Licensed E-Waste Recycler</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="partner-regions">Service Regions (Comma-separated)</FieldLabel>
                <Input
                  id="partner-regions"
                  value={regionsText}
                  onChange={(e) => setRegionsText(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="partner-permit">NESREA / State Permit Ref (If Applicable)</FieldLabel>
                <Input
                  id="partner-permit"
                  placeholder="Required for hazardous WEEE recycling"
                  value={permitReference}
                  onChange={(e) => setPermitReference(e.target.value)}
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={handlesHazardous}
                    onChange={(e) => setHandlesHazardous(e.target.checked)}
                  />
                  Request hazardous WEEE authorisation (requires admin permit verification)
                </label>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" loading={submitting}>Submit Partner Application</Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </AppShellLayout>
  );
}
