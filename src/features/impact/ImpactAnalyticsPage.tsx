import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
import { formatMinorCurrency, majorToMinorUnits } from '@/domain/currency';
import { formatEnumLabel } from '@/domain/displayLabels';
import {
  aggregateImpactRecords,
  gramsToKilograms,
  selectNetExportImpactRecords,
} from '@/domain/impact';
import { formatFirestoreTimestamp, sanitizeFirestoreError } from '@/domain/privacy';
import { canAttestCustodyRole } from '@/domain/roles';
import type { RecoveryOutcomeType } from '@/domain/types';
import { useAuth } from '@/features/auth/AuthContext';
import { VerificationBadge } from '@/features/passports/PassportComponents';
import { buildCsvContent, downloadCsvFile } from '@/lib/csv';
import { createImpactRecord, listImpactRecords } from '@/services/impactService';
import { listPassports } from '@/services/passportService';

export function ImpactAnalyticsPage() {
  const { firebaseUser, activeOrgId, activeMembership } = useAuth();
  const queryClient = useQueryClient();

  const [passportId, setPassportId] = useState('');
  const [outcomeType, setOutcomeType] = useState<RecoveryOutcomeType>('REPAIRED');
  const [measuredWeightGrams, setMeasuredWeightGrams] = useState('');
  const [economicValueMajor, setEconomicValueMajor] = useState('0');
  const [currencyCode, setCurrencyCode] = useState(
    activeMembership?.organisation.currencyCode ?? 'NGN',
  );
  const [evidenceReference, setEvidenceReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const impactQuery = useQuery({
    queryKey: ['impact-records', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listImpactRecords({
        actorUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const passportsQuery = useQuery({
    queryKey: ['passports-for-impact', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listPassports({
        ownerUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const records = impactQuery.data ?? [];
  const summary = aggregateImpactRecords(records);

  const chartData = [
    { outcome: 'Reused', count: summary.netCountsByOutcome.REUSED },
    { outcome: 'Repaired', count: summary.netCountsByOutcome.REPAIRED },
    { outcome: 'Refurbished', count: summary.netCountsByOutcome.REFURBISHED },
    { outcome: 'Recycled', count: summary.netCountsByOutcome.RECYCLED },
  ];

  const handleRecordOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const selectedPassport = (passportsQuery.data ?? []).find((p) => p.id === passportId);
    if (!selectedPassport) {
      setFeedback({ tone: 'error', text: 'Select a Digital Rebirth Passport to log an outcome.' });
      return;
    }

    const parsedWeight = measuredWeightGrams.trim() ? Number(measuredWeightGrams) : null;
    if (
      parsedWeight !== null &&
      (!Number.isInteger(parsedWeight) || parsedWeight <= 0)
    ) {
      setFeedback({
        tone: 'error',
        text: 'Measured weight must be a positive whole number in grams.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const level = canAttestCustodyRole(activeMembership?.membership.role)
        ? 'ATTESTED'
        : 'RECORDED';

      await createImpactRecord({
        resourceId: selectedPassport.resourceId,
        passportId: selectedPassport.id,
        actorUid: firebaseUser.uid,
        organisationId: activeOrgId,
        outcomeType,
        estimatedWeightGrams: null,
        measuredWeightGrams: parsedWeight,
        economicValueMinor: majorToMinorUnits(Number(economicValueMajor || 0), currencyCode),
        currencyCode,
        evidenceReference: evidenceReference.trim() || null,
        verificationLevel: level,
      });

      setEvidenceReference('');
      setMeasuredWeightGrams('');
      setEconomicValueMajor('0');
      await queryClient.invalidateQueries({
        queryKey: ['impact-records', activeOrgId ?? firebaseUser.uid],
      });
      setFeedback({
        tone: 'success',
        text: evidenceReference.trim()
          ? `Documented ${outcomeType} impact record saved (${level}) awaiting verification review.`
          : `Draft ${outcomeType} impact record saved (${level}). Supply an evidence reference & weight before independent verification.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: sanitizeFirestoreError(err, 'Could not save impact record.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const netExportRecords = selectNetExportImpactRecords(records);

  const handleExportCsv = (includeAuditLedger = false) => {
    const exportSource = includeAuditLedger ? records : netExportRecords;

    const rows = exportSource.map((r) => ({
      recordId: r.id,
      resourceId: r.resourceId,
      passportId: r.passportId,
      outcomeType: r.outcomeType,
      verificationLevel: r.verificationLevel,
      reviewStatus: r.reviewStatus ?? 'PENDING_REVIEW',
      reviewedByUid: r.reviewedByUid ?? '',
      reviewedAt: formatFirestoreTimestamp(r.reviewedAt),
      reviewRationale: r.reviewRationale ?? '',
      methodologyVersion: r.methodologyVersion,
      estimatedWeightGrams: r.estimatedWeightGrams ?? '',
      measuredWeightGrams: r.measuredWeightGrams ?? '',
      verifiedWeightGrams: r.verifiedWeightGrams ?? '',
      economicValueMinor: r.economicValueMinor,
      currencyCode: r.currencyCode,
      evidenceReference: r.evidenceReference ?? '',
      createdAt: r.createdAt,
    }));

    const csv = buildCsvContent(
      [
        'recordId',
        'resourceId',
        'passportId',
        'outcomeType',
        'verificationLevel',
        'reviewStatus',
        'reviewedByUid',
        'reviewedAt',
        'reviewRationale',
        'methodologyVersion',
        'estimatedWeightGrams',
        'measuredWeightGrams',
        'verifiedWeightGrams',
        'economicValueMinor',
        'currencyCode',
        'evidenceReference',
        'createdAt',
      ],
      rows,
    );
    const suffix = includeAuditLedger ? 'audit-ledger' : 'net-approved-outcomes';
    downloadCsvFile(`rebirth-os-${suffix}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Impact Analytics & SDG 12 Reporting</h1>
            <p className="mt-1 text-sm text-slate-600">
              Methodology v{summary.methodologyVersion} · Net CSV includes deduplicated APPROVED outcomes with documentary evidence only. Full Audit CSV preserves drafts, pending, and rejected claims.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => handleExportCsv(false)}
              disabled={netExportRecords.length === 0}
              title={
                netExportRecords.length === 0
                  ? 'No admin-approved evidenced outcomes ready for Net export'
                  : undefined
              }
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export Net CSV ({netExportRecords.length})
            </Button>
            <Button
              variant="outline"
              onClick={() => handleExportCsv(true)}
              disabled={records.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export Full Audit CSV
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Net Approved Outcomes
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {summary.approvedOutcomeCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.totalDocumentedOutcomes} documented · {summary.pendingReviewCount} pending ·{' '}
              {summary.correctionRequestedCount} correction · {summary.rejectedRecordCount} rejected
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Estimated Weight
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {gramsToKilograms(summary.totalEstimatedWeightGrams)} kg
            </p>
            <p className="mt-1 text-xs text-slate-500">Unweighed estimate only</p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Measured Weight
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {gramsToKilograms(summary.totalMeasuredWeightGrams)} kg
            </p>
            <p className="mt-1 text-xs text-slate-500">Physically weighed during intake/recovery</p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Independently Verified Mass
            </p>
            <p className="mt-2 text-2xl font-semibold text-emerald-800">
              {gramsToKilograms(summary.totalVerifiedWeightGrams)} kg
            </p>
            <p className="mt-1 text-xs text-slate-500">Substantiated audit-grade mass</p>
          </Card>
        </div>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Recovery Outcomes Breakdown</h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="outcome" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#065f46" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Record Documented Recovery Outcome</h2>
          <form onSubmit={handleRecordOutcome} className="mt-4 grid gap-4 sm:grid-cols-3">
            {feedback && (
              <div className="sm:col-span-3">
                <AlertBanner tone={feedback.tone} message={feedback.text} />
              </div>
            )}
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="imp-pass" required>Digital Rebirth Passport</FieldLabel>
              <Select
                id="imp-pass"
                value={passportId}
                onChange={(e) => setPassportId(e.target.value)}
                required
              >
                <option value="">-- Select a passport --</option>
                {(passportsQuery.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.passportNumber} — {p.resourceTitle}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="imp-out">Recovery Outcome</FieldLabel>
              <Select
                id="imp-out"
                value={outcomeType}
                onChange={(e) => setOutcomeType(e.target.value as RecoveryOutcomeType)}
              >
                <option value="REUSED">Reused</option>
                <option value="REPAIRED">Repaired</option>
                <option value="REFURBISHED">Refurbished</option>
                <option value="RECYCLED">Recycled</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="imp-wt">Measured Weight (Grams)</FieldLabel>
              <Input
                id="imp-wt"
                type="number"
                min="1"
                placeholder="e.g., 1450"
                value={measuredWeightGrams}
                onChange={(e) => setMeasuredWeightGrams(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="imp-val">Documented Economic Value</FieldLabel>
              <Input
                id="imp-val"
                type="number"
                min="0"
                step="0.01"
                value={economicValueMajor}
                onChange={(e) => setEconomicValueMajor(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="imp-cur">ISO Currency</FieldLabel>
              <Input
                id="imp-cur"
                maxLength={3}
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
              />
            </div>
            <div className="sm:col-span-3">
              <FieldLabel htmlFor="imp-ev">Evidence Reference (Receipt / Weighbridge / Certificate Ref)</FieldLabel>
              <Input
                id="imp-ev"
                value={evidenceReference}
                onChange={(e) => setEvidenceReference(e.target.value)}
                placeholder="e.g., Recovery Receipt #REC-2026-011"
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" loading={submitting}>Save Impact Record</Button>
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Documented Impact Ledger</h2>
          <div className="mt-4">
            {impactQuery.isLoading ? (
              <LoadingState message="Loading impact records..." />
            ) : records.length === 0 ? (
              <EmptyState
                title="No documented recovery outcomes yet"
                description="Completed recovery outcomes logged above appear here with explicit verification tiers."
              />
            ) : (
              <div className="divide-y divide-slate-200 text-sm">
                {records.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-medium text-slate-900">
                        {formatEnumLabel(r.outcomeType)} · Passport {r.passportId}
                      </p>
                      <p className="text-xs text-slate-500">
                        Measured: {r.measuredWeightGrams ? `${r.measuredWeightGrams} g` : 'N/A'} ·
                        Verified: {r.verifiedWeightGrams ? `${r.verifiedWeightGrams} g` : 'N/A'} ·
                        Value: {formatMinorCurrency(r.economicValueMinor, r.currencyCode)} · v
                        {r.methodologyVersion}
                      </p>
                      {r.reviewRationale && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          Review Note: {r.reviewRationale}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {r.reviewStatus && (
                        <Badge
                          tone={
                            r.reviewStatus === 'APPROVED'
                              ? 'emerald'
                              : r.reviewStatus === 'REJECTED'
                                ? 'rose'
                                : 'amber'
                          }
                        >
                          {formatEnumLabel(r.reviewStatus)}
                        </Badge>
                      )}
                      <VerificationBadge level={r.verificationLevel} />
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
