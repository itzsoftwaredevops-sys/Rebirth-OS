import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  FieldError,
  FieldLabel,
  Input,
  Select,
} from '@/components/ui/primitives';
import { COUNTRY_CONFIGURATIONS } from '@/config/countries';
import { useAuth } from '@/features/auth/AuthContext';
import { createOrganisation } from '@/services/organisationService';
import {
  createOrganisationSchema,
  type CreateOrganisationInput,
} from '@/validation/schemas';

export function OrganisationPage() {
  const { firebaseUser, profile, memberships, activeMembership, setActiveOrgId, refreshSession } =
    useAuth();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrganisationInput>({
    resolver: zodResolver(createOrganisationSchema),
    defaultValues: {
      organisationType: 'SME',
      countryCode: profile?.countryCode ?? 'NG',
      currencyCode: 'NGN',
    },
  });

  const onSubmit = async (data: CreateOrganisationInput) => {
    if (!firebaseUser) return;
    setFeedback(null);
    try {
      const org = await createOrganisation(
        {
          uid: firebaseUser.uid,
          email: firebaseUser.email ?? '',
          displayName: profile?.displayName ?? firebaseUser.displayName ?? 'Admin',
        },
        data,
      );
      await refreshSession();
      setActiveOrgId(org.id);
      reset();
      setFeedback({
        tone: 'success',
        text: `Organisation "${org.name}" created with PENDING verification status.`,
      });
    } catch {
      setFeedback({
        tone: 'error',
        text: 'Could not create organisation. Confirm your account is active and try again.',
      });
    }
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Organisation Management</h1>
          <p className="mt-1 text-sm text-slate-600">
            Every organisation workspace isolates its private resources, passports, and audit logs.
          </p>
        </div>

        {activeMembership && (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {activeMembership.organisation.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Legal Name: {activeMembership.organisation.legalName} ·{' '}
                  {activeMembership.organisation.organisationType}
                </p>
              </div>
              <Badge
                tone={
                  activeMembership.organisation.verificationStatus === 'VERIFIED'
                    ? 'emerald'
                    : 'amber'
                }
              >
                {activeMembership.organisation.verificationStatus}
              </Badge>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500">Country / Currency</dt>
                <dd className="font-medium text-slate-900">
                  {activeMembership.organisation.countryCode} ·{' '}
                  {activeMembership.organisation.currencyCode}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Your Active Role</dt>
                <dd className="font-medium text-slate-900">{activeMembership.membership.role}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Address</dt>
                <dd className="font-medium text-slate-900">
                  {activeMembership.organisation.address}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Create New Organisation</h2>
          <p className="mt-1 text-xs text-slate-500">
            You currently belong to {memberships.length} organisation(s).
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 grid gap-4 sm:grid-cols-2">
            {feedback && (
              <div className="sm:col-span-2">
                <AlertBanner tone={feedback.tone} message={feedback.text} />
              </div>
            )}

            <div>
              <FieldLabel htmlFor="org-name" required>Display Name</FieldLabel>
              <Input id="org-name" {...register('name')} />
              <FieldError message={errors.name?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="org-legal" required>Legal Registered Name</FieldLabel>
              <Input id="org-legal" {...register('legalName')} />
              <FieldError message={errors.legalName?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="org-type" required>Organisation Type</FieldLabel>
              <Select id="org-type" {...register('organisationType')}>
                <option value="SME">SME</option>
                <option value="CORPORATION">Corporation</option>
                <option value="UNIVERSITY">University / Institution</option>
                <option value="GOVERNMENT">Government Agency</option>
                <option value="NGO">NGO / Non-Profit</option>
                <option value="REPAIR_WORKSHOP">Repair Workshop</option>
                <option value="REFURBISHER">Refurbishment Business</option>
                <option value="RECYCLER">Licensed E-Waste Recycler</option>
              </Select>
              <FieldError message={errors.organisationType?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="org-country" required>Country</FieldLabel>
              <Select id="org-country" {...register('countryCode')}>
                {COUNTRY_CONFIGURATIONS.map((c) => (
                  <option key={c.countryCode} value={c.countryCode}>
                    {c.name} ({c.countryCode})
                  </option>
                ))}
              </Select>
              <FieldError message={errors.countryCode?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="org-currency" required>ISO Currency Code</FieldLabel>
              <Input id="org-currency" maxLength={3} {...register('currencyCode')} />
              <FieldError message={errors.currencyCode?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="org-address" required>Physical Address</FieldLabel>
              <Input id="org-address" {...register('address')} />
              <FieldError message={errors.address?.message} />
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" loading={isSubmitting}>Create Organisation</Button>
            </div>
          </form>
        </Card>
      </div>
    </AppShellLayout>
  );
}
