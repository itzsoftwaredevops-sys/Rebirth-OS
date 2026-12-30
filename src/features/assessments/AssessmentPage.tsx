import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ClipboardCheck } from 'lucide-react';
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
  Textarea,
} from '@/components/ui/primitives';
import { formatEnumLabel } from '@/domain/displayLabels';
import type { ResourceAssessment } from '@/domain/types';
import { useAuth } from '@/features/auth/AuthContext';
import { listAssessments, runAndSaveAssessment } from '@/services/assessmentService';
import { listResources } from '@/services/resourceService';

export function AssessmentPage() {
  const { firebaseUser, activeOrgId } = useAuth();
  const queryClient = useQueryClient();

  const [selectedResourceId, setSelectedResourceId] = useState('');
  const [powersOn, setPowersOn] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [isComplete, setIsComplete] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [availableParts, setAvailableParts] = useState('');
  const [repairHistory, setRepairHistory] = useState('');
  const [swollenBattery, setSwollenBattery] = useState(false);
  const [crackedCrt, setCrackedCrt] = useState(false);
  const [burntPcb, setBurntPcb] = useState(false);
  const [mercuryLamp, setMercuryLamp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [latestResult, setLatestResult] = useState<ResourceAssessment | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resourcesQuery = useQuery({
    queryKey: ['resources', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listResources({
        ownerUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const assessmentsQuery = useQuery({
    queryKey: ['assessments', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listAssessments({
        assessorUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const handleRunAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const resource = (resourcesQuery.data ?? []).find((r) => r.id === selectedResourceId);
    if (!resource) {
      setErrorMessage('Select a registered resource to assess.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const saved = await runAndSaveAssessment({
        resource,
        assessorUid: firebaseUser.uid,
        input: {
          categoryId: resource.categoryId,
          condition: resource.condition,
          approximateAgeYears: resource.approximateAgeYears,
          damageDescription: resource.description,
          powersOn: powersOn === 'unknown' ? null : powersOn === 'yes',
          isComplete: isComplete === 'unknown' ? null : isComplete === 'yes',
          availableParts,
          repairHistory,
          evidenceCount: resource.evidenceReferences.length,
          hazardousIndicators: {
            swollenOrLeakingBattery: swollenBattery,
            crackedCrtDisplay: crackedCrt,
            burntPcbOrChemicalOdor: burntPcb,
            mercuryContainingLamp: mercuryLamp,
          },
        },
      });
      setLatestResult(saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['assessments', activeOrgId ?? firebaseUser.uid] }),
        queryClient.invalidateQueries({ queryKey: ['resources', activeOrgId ?? firebaseUser.uid] }),
      ]);
    } catch {
      setErrorMessage('Could not save resource assessment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">AI-Assisted Resource Assessment</h1>
          <p className="mt-1 text-sm text-slate-600">
            Deterministic, explainable triage engine (v1.0.0) with mandatory hazardous safety gating.
            Never auto-approves hazardous or specialist WEEE handling.
          </p>
        </div>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Run New Assessment</h2>
          {resourcesQuery.isLoading ? (
            <div className="mt-4"><LoadingState message="Loading registered resources..." /></div>
          ) : !resourcesQuery.data?.length ? (
            <div className="mt-4">
              <EmptyState
                title="No resources available for assessment"
                description="Register an electronic resource first before running an assessment."
              />
            </div>
          ) : (
            <form onSubmit={handleRunAssessment} className="mt-4 grid gap-4 sm:grid-cols-2">
              {errorMessage && (
                <div className="sm:col-span-2">
                  <AlertBanner tone="error" message={errorMessage} />
                </div>
              )}

              <div className="sm:col-span-2">
                <FieldLabel htmlFor="assess-res" required>Select Registered Resource</FieldLabel>
                <Select
                  id="assess-res"
                  value={selectedResourceId}
                  onChange={(e) => setSelectedResourceId(e.target.value)}
                  required
                >
                  <option value="">-- Choose a resource --</option>
                  {resourcesQuery.data.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({formatEnumLabel(r.condition)} · {formatEnumLabel(r.lifecycleStatus)})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <FieldLabel htmlFor="assess-power">Does the device power on?</FieldLabel>
                <Select
                  id="assess-power"
                  value={powersOn}
                  onChange={(e) => setPowersOn(e.target.value as 'yes' | 'no' | 'unknown')}
                >
                  <option value="unknown">Unknown / Untested</option>
                  <option value="yes">Yes — Powers On</option>
                  <option value="no">No — Does Not Power On</option>
                </Select>
              </div>

              <div>
                <FieldLabel htmlFor="assess-complete">Are core components complete?</FieldLabel>
                <Select
                  id="assess-complete"
                  value={isComplete}
                  onChange={(e) => setIsComplete(e.target.value as 'yes' | 'no' | 'unknown')}
                >
                  <option value="unknown">Unknown</option>
                  <option value="yes">Yes — Complete Unit</option>
                  <option value="no">No — Missing Parts</option>
                </Select>
              </div>

              <div>
                <FieldLabel htmlFor="assess-parts">Available Parts / Accessories</FieldLabel>
                <Input
                  id="assess-parts"
                  placeholder="e.g., Original charger, RAM intact, SSD removed"
                  value={availableParts}
                  onChange={(e) => setAvailableParts(e.target.value)}
                />
              </div>

              <div>
                <FieldLabel htmlFor="assess-history">Repair History (Optional)</FieldLabel>
                <Textarea
                  id="assess-history"
                  rows={2}
                  placeholder="Any previous screen/battery replacement or diagnostic notes"
                  value={repairHistory}
                  onChange={(e) => setRepairHistory(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-900">
                  Hazardous Screening Checklist (Triggers Mandatory Specialist Review)
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 text-xs text-slate-800">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={swollenBattery} onChange={(e) => setSwollenBattery(e.target.checked)} />
                    Swollen, punctured, or leaking lithium-ion battery
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={crackedCrt} onChange={(e) => setCrackedCrt(e.target.checked)} />
                    Cracked or legacy CRT display glass
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={burntPcb} onChange={(e) => setBurntPcb(e.target.checked)} />
                    Burnt PCB, chemical odor, or leaking capacitors
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={mercuryLamp} onChange={(e) => setMercuryLamp(e.target.checked)} />
                    Mercury-containing backlight or lamp
                  </label>
                </div>
              </div>

              <div className="sm:col-span-2">
                <Button type="submit" loading={submitting}>
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  Run Deterministic Assessment
                </Button>
              </div>
            </form>
          )}
        </Card>

        {latestResult && (
          <Card className="border-emerald-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge tone={latestResult.recommendation === 'SPECIALIST_REVIEW_REQUIRED' ? 'rose' : 'emerald'}>
                  {formatEnumLabel(latestResult.recommendation)}
                </Badge>
                {latestResult.humanReviewRequired && (
                  <Badge tone="amber">Human Review Required</Badge>
                )}
              </div>
              <span className="text-xs text-slate-500">
                Confidence: {latestResult.confidenceScore}% · Evidence Completeness:{' '}
                {latestResult.evidenceCompleteness}% · Rules v{latestResult.rulesVersion}
              </span>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div>
                <h3 className="font-semibold text-slate-900">Reasoning</h3>
                <ul className="mt-1 list-disc pl-5 text-slate-700">
                  {latestResult.reasoning.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>

              {latestResult.safetyWarnings.length > 0 && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    Safety & Compliance Warnings
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    {latestResult.safetyWarnings.map((w) => <li key={w}>{w}</li>)}
                  </ul>
                </div>
              )}

              {latestResult.missingInformation.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-slate-500">
                    Missing Information (Improves Confidence)
                  </h3>
                  <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">
                    {latestResult.missingInformation.map((m) => <li key={m}>{m}</li>)}
                  </ul>
                </div>
              )}
            </div>
          </Card>
        )}

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Recent Assessments</h2>
          <div className="mt-4">
            {assessmentsQuery.isLoading ? (
              <LoadingState message="Loading assessment history..." />
            ) : !assessmentsQuery.data?.length ? (
              <EmptyState title="No assessments recorded yet" description="Saved assessments appear here with full explainability." />
            ) : (
              <div className="divide-y divide-slate-200 text-sm">
                {assessmentsQuery.data.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-medium text-slate-900">Resource: {a.resourceId}</p>
                      <p className="text-xs text-slate-500">{a.reasoning[0]}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={a.recommendation === 'SPECIALIST_REVIEW_REQUIRED' ? 'rose' : 'emerald'}>
                        {formatEnumLabel(a.recommendation)}
                      </Badge>
                      <span className="text-xs text-slate-500">{a.confidenceScore}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>
    </AppShellLayout>
  );
}
