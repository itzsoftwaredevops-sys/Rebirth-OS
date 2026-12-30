import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Building2, PlusCircle, QrCode, Users } from 'lucide-react';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import { Badge, Card } from '@/components/ui/primitives';
import { aggregateImpactRecords, gramsToKilograms } from '@/domain/impact';
import { useAuth } from '@/features/auth/AuthContext';
import { listImpactRecords } from '@/services/impactService';
import { listPassports } from '@/services/passportService';
import { listResources } from '@/services/resourceService';

export function OverviewPage() {
  const { firebaseUser, profile, activeOrgId, activeMembership, memberships } = useAuth();

  const resourcesQuery = useQuery({
    queryKey: ['overview-resources', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listResources({
        ownerUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const passportsQuery = useQuery({
    queryKey: ['overview-passports', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listPassports({
        ownerUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const impactQuery = useQuery({
    queryKey: ['overview-impact', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listImpactRecords({
        actorUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const resources = resourcesQuery.data ?? [];
  const passports = passportsQuery.data ?? [];
  const impactSummary = aggregateImpactRecords(impactQuery.data ?? []);

  const awaitingAssessment = resources.filter((r) => r.lifecycleStatus === 'REGISTERED').length;
  const activeRecoveries = passports.filter((p) =>
    ['MATCHED', 'COLLECTED', 'IN_PROCESSING'].includes(p.currentStatus),
  ).length;

  return (
    <AppShellLayout>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Welcome, {profile?.displayName ?? 'User'}
            </h1>
            <p className="text-sm text-slate-600">
              {activeMembership
                ? `Active Organisation: ${activeMembership.organisation.name} (${activeMembership.membership.role})`
                : 'Operating in your Personal Workspace.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/app/resources/new"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Register Resource
            </Link>
            <Link
              to="/app/impact"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Impact Report
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="flex h-full flex-col justify-between gap-4 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Registered Resources
            </p>
            <div className="space-y-1">
              <p className="text-2xl font-semibold tabular-nums text-slate-900">
                {resources.length}
              </p>
              <p className="text-xs text-slate-500">{awaitingAssessment} awaiting assessment</p>
            </div>
          </Card>
          <Card className="flex h-full flex-col justify-between gap-4 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Active Recoveries
            </p>
            <div className="space-y-1">
              <p className="text-2xl font-semibold tabular-nums text-slate-900">
                {activeRecoveries}
              </p>
              <p className="text-xs text-slate-500">
                {passports.length} Digital Rebirth Passport(s)
              </p>
            </div>
          </Card>
          <Card className="flex h-full flex-col justify-between gap-4 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Documented Outcomes
            </p>
            <div className="space-y-1">
              <p className="text-2xl font-semibold tabular-nums text-slate-900">
                {impactSummary.totalDocumentedOutcomes}
              </p>
              <p className="text-xs text-slate-500">
                {impactSummary.verifiedOutcomeCount} independently verified
              </p>
            </div>
          </Card>
          <Card className="flex h-full flex-col justify-between gap-4 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Verified Mass / Workspaces
            </p>
            <div className="space-y-1">
              <p className="text-2xl font-semibold tabular-nums text-slate-900">
                {gramsToKilograms(impactSummary.totalVerifiedWeightGrams)} kg
              </p>
              <p className="text-xs text-slate-500">{memberships.length} org membership(s)</p>
            </div>
          </Card>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Building2,
              title: 'Organisation Workspace',
              desc: 'Configure legal entity profile, country, ISO currency, and verification status.',
              to: '/app/organisation',
            },
            {
              icon: Users,
              title: 'Team & Roles',
              desc: 'Invite members with scoped roles (Admin, Business Owner, Partner, Auditor).',
              to: '/app/users',
            },
            {
              icon: BarChart3,
              title: 'Impact Intelligence & CSV',
              desc: 'Inspect deduplicated recovery outcomes, separate estimated vs. verified mass, and export CSV reports.',
              to: '/app/impact',
            },
          ].map(({ icon: Icon, title, desc, to }) => (
            <Link key={title} to={to} className="block">
              <Card className="h-full transition-colors hover:border-emerald-300">
                <Icon className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                <h2 className="mt-3 text-sm font-semibold text-slate-900">{title}</h2>
                <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </AppShellLayout>
  );
}

export function ModulePlaceholderPage({
  title,
  phase,
  description,
}: {
  title: string;
  phase: string;
  description: string;
}) {
  return (
    <AppShellLayout>
      <Card>
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          <Badge tone="sky">{phase}</Badge>
        </div>
        <h1 className="mt-3 text-xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{description}</p>
      </Card>
    </AppShellLayout>
  );
}
