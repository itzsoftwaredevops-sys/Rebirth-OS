import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ExternalLink, ShieldAlert } from 'lucide-react';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  FieldError,
  FieldLabel,
  Input,
  LoadingState,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { formatEnumLabel } from '@/domain/displayLabels';
import { formatPublicLocation, sanitizeFirestoreError } from '@/domain/privacy';
import { verifyCustodyEventChain } from '@/domain/passport';
import { canAttestCustodyRole } from '@/domain/roles';
import type { VerificationLevel } from '@/domain/types';
import { useAuth } from '@/features/auth/AuthContext';
import {
  appendCustodyEvent,
  getPassportById,
  listPassportEvents,
  togglePassportVisibility,
} from '@/services/passportService';
import { custodyEventInputSchema, type CustodyEventFormInput } from '@/validation/schemas';
import { PassportQrCode, VerificationBadge } from './PassportComponents';

export function PassportDetailPage() {
  const { passportId } = useParams<{ passportId: string }>();
  const queryClient = useQueryClient();
  const { firebaseUser, activeMembership, isPlatformAdmin } = useAuth();
  const [chainStatus, setChainStatus] = useState<{ valid: boolean; brokenAtIndex: number | null } | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [toggling, setToggling] = useState(false);
  const [locCity, setLocCity] = useState('Dutse');
  const [locRegion, setLocRegion] = useState('Jigawa');
  const [locCountry, setLocCountry] = useState('NG');

  const passportQuery = useQuery({
    queryKey: ['passport', passportId],
    queryFn: () => getPassportById(passportId!),
    enabled: Boolean(passportId),
  });

  const eventsQuery = useQuery({
    queryKey: ['passport-events', passportId],
    queryFn: () => listPassportEvents(passportId!),
    enabled: Boolean(passportId),
  });

  useEffect(() => {
    if (!eventsQuery.data) return;
    verifyCustodyEventChain(eventsQuery.data).then(setChainStatus).catch(() => setChainStatus(null));
  }, [eventsQuery.data]);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CustodyEventFormInput>({
    resolver: zodResolver(custodyEventInputSchema),
    defaultValues: {
      eventType: 'CUSTODY_TRANSFERRED',
      location: 'Dutse, Jigawa, NG',
    },
  });

  const passport = passportQuery.data;
  const canAttest = isPlatformAdmin || canAttestCustodyRole(activeMembership?.membership.role);
  const isLockedVerified = passport?.verificationLevel === 'INDEPENDENTLY_VERIFIED' && !isPlatformAdmin;

  const updateStructuredLocation = (city: string, region: string, country: string) => {
    setLocCity(city);
    setLocRegion(region);
    setLocCountry(country);
    setValue('location', formatPublicLocation(city, region, country), { shouldValidate: true });
  };

  const onAppendEvent = async (data: CustodyEventFormInput) => {
    if (!passport || !firebaseUser) return;
    if (isLockedVerified) {
      setFeedback({
        tone: 'error',
        text: 'Independently verified passports can only be updated by platform administrators.',
      });
      return;
    }
    setFeedback(null);
    const level: VerificationLevel = canAttest ? 'ATTESTED' : 'RECORDED';
    try {
      await appendCustodyEvent({
        passport,
        actorUid: firebaseUser.uid,
        verificationLevel: level,
        input: data,
      });
      reset({
        eventType: 'CUSTODY_TRANSFERRED',
        newCustodianId: '',
        location: formatPublicLocation(locCity, locRegion, locCountry),
        notes: '',
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['passport', passportId] }),
        queryClient.invalidateQueries({ queryKey: ['passport-events', passportId] }),
      ]);
      setFeedback({
        tone: 'success',
        text: `Append-only custody event recorded (${level}) and chained with SHA-256.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: sanitizeFirestoreError(err, 'Failed to append custody event.'),
      });
    }
  };

  const handleToggleVisibility = async () => {
    if (!passport || !firebaseUser) return;
    if (isLockedVerified) {
      setFeedback({
        tone: 'error',
        text: 'Independently verified passport visibility is locked to platform administrators.',
      });
      return;
    }
    setToggling(true);
    try {
      const next = await togglePassportVisibility(passport, firebaseUser.uid);
      await queryClient.invalidateQueries({ queryKey: ['passport', passportId] });
      setFeedback({ tone: 'success', text: `Public passport visibility set to ${next}.` });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: sanitizeFirestoreError(err, 'Could not update passport visibility.'),
      });
    } finally {
      setToggling(false);
    }
  };

  return (
    <AppShellLayout>
      {passportQuery.isLoading ? (
        <LoadingState message="Loading Digital Rebirth Passport..." />
      ) : !passport ? (
        <EmptyState
          title="Passport not found"
          description="This passport does not exist or is outside your active organisation scope."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-emerald-800">
                  {passport.passportNumber}
                </span>
                <VerificationBadge level={passport.verificationLevel} />
                <Badge tone="sky">{formatEnumLabel(passport.currentStatus)}</Badge>
              </div>
              <h1 className="mt-2 text-2xl font-semibold text-slate-900">
                {passport.resourceTitle}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {passport.manufacturer ?? 'Unknown Manufacturer'} · {passport.model ?? 'Unknown Model'} ·{' '}
                {formatEnumLabel(passport.condition)}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  loading={toggling}
                  disabled={isLockedVerified}
                  onClick={handleToggleVisibility}
                >
                  Visibility: {formatEnumLabel(passport.publicVisibility)}
                </Button>
                {passport.publicVisibility === 'PUBLIC' && (
                  <Link
                    to={`/passport/${passport.passportNumber}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                  >
                    Open Public QR View
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>

              {chainStatus && (
                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <div className="flex items-center gap-2 font-semibold">
                    {chainStatus.valid ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                        <span>SHA-256 Event Chain Intact ({eventsQuery.data?.length ?? 0} events)</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-4 w-4 text-rose-700" aria-hidden="true" />
                        <span>Chain Integrity Mismatch at Event #{(chainStatus.brokenAtIndex ?? 0) + 1}</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-slate-500">
                    Disclosure: Client-side SHA-256 chaining is tamper-evident only and is not
                    blockchain verification or independent proof that a physical event occurred.
                  </p>
                </div>
              )}
            </Card>

            <Card className="flex flex-col items-center justify-center text-center">
              <PassportQrCode passportNumber={passport.passportNumber} />
              <p className="mt-2 text-xs text-slate-500">
                Scan to resolve sanitized public passport status.
              </p>
            </Card>
          </div>

          {feedback && <AlertBanner tone={feedback.tone} message={feedback.text} />}

          <Card>
            <h2 className="text-base font-semibold text-slate-900">Append Custody Event</h2>
            <p className="mt-1 text-xs text-slate-500">
              Custody events are append-only and cannot be edited or deleted once recorded. Your
              submission will be tagged as{' '}
              <strong>{canAttest ? 'ATTESTED' : 'RECORDED'}</strong>.
            </p>
            {isLockedVerified && (
              <div className="mt-3">
                <AlertBanner
                  tone="warning"
                  message="This passport is Independently Verified and locked from standard custody or visibility edits. Contact a platform administrator for review updates."
                />
              </div>
            )}
            <form onSubmit={handleSubmit(onAppendEvent)} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="ev-type" required>Event Type</FieldLabel>
                <Select id="ev-type" {...register('eventType')}>
                  <option value="CUSTODY_TRANSFERRED">Custody Transferred</option>
                  <option value="COLLECTED">Collected</option>
                  <option value="IN_PROCESSING">In Processing</option>
                  <option value="RECOVERED">Recovered</option>
                  <option value="DISPUTED">Disputed</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="ev-custodian" required>New Custodian ID / Name</FieldLabel>
                <Input id="ev-custodian" placeholder="e.g., partner-org-id or custodian name" {...register('newCustodianId')} />
                <FieldError message={errors.newCustodianId?.message} />
              </div>
              <div className="sm:col-span-2 grid gap-3 sm:grid-cols-3">
                <input type="hidden" {...register('location')} />
                <div>
                  <FieldLabel htmlFor="ev-city" required>City (Coarse Public Only)</FieldLabel>
                  <Input
                    id="ev-city"
                    placeholder="e.g., Dutse"
                    value={locCity}
                    onChange={(e) => updateStructuredLocation(e.target.value, locRegion, locCountry)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="ev-region" required>State / Region</FieldLabel>
                  <Input
                    id="ev-region"
                    placeholder="e.g., Jigawa"
                    value={locRegion}
                    onChange={(e) => updateStructuredLocation(locCity, e.target.value, locCountry)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="ev-country" required>Country Code</FieldLabel>
                  <Input
                    id="ev-country"
                    maxLength={2}
                    placeholder="NG"
                    value={locCountry}
                    onChange={(e) =>
                      updateStructuredLocation(locCity, locRegion, e.target.value.toUpperCase())
                    }
                  />
                </div>
                <div className="sm:col-span-3">
                  <FieldError message={errors.location?.message} />
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="ev-ref">Evidence Reference (Optional)</FieldLabel>
                <Input id="ev-ref" placeholder="e.g., Handover Slip #HS-019" {...register('evidenceReference')} />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="ev-notes" required>Event Notes</FieldLabel>
                <Textarea id="ev-notes" rows={2} {...register('notes')} />
                <FieldError message={errors.notes?.message} />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" loading={isSubmitting} disabled={isLockedVerified}>
                  Record Custody Event
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-slate-900">Chain of Custody Timeline</h2>
            {eventsQuery.isLoading ? (
              <LoadingState message="Loading custody timeline..." />
            ) : !eventsQuery.data?.length ? (
              <EmptyState title="No custody events" description="Custody events will appear chronologically." />
            ) : (
              <ol className="mt-4 space-y-4 border-l-2 border-emerald-200 pl-4">
                {eventsQuery.data.map((ev) => (
                  <li key={ev.id} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{ev.eventType}</span>
                      <VerificationBadge level={ev.verificationLevel} />
                      <span className="text-xs text-slate-500">{ev.timestamp}</span>
                    </div>
                    <p className="text-sm text-slate-700">{ev.notes}</p>
                    <p className="text-xs text-slate-500">
                      Location: {ev.location} · Custodian: {ev.newCustodianId}
                    </p>
                    <p className="truncate font-mono text-[11px] text-slate-400">
                      SHA-256: {ev.eventHash}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      )}
    </AppShellLayout>
  );
}
