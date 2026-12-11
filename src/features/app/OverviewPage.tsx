import { Link } from 'react-router-dom';
import { Building2, PlusCircle, QrCode, Users } from 'lucide-react';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import { Badge, Card } from '@/components/ui/primitives';
import { useAuth } from '@/features/auth/AuthContext';

export function OverviewPage() {
  const { profile, activeMembership, memberships } = useAuth();

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Welcome, {profile?.displayName ?? 'User'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {activeMembership
                ? `Active Organisation: ${activeMembership.organisation.name} (${activeMembership.membership.role})`
                : 'Operating in your Personal Workspace.'}
            </p>
          </div>
          <Link
            to="/app/organisation"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Building2 className="h-4 w-4" aria-hidden="true" />
            Manage Organisation
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Active Memberships
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{memberships.length}</p>
            <p className="mt-1 text-xs text-slate-500">Multi-tenant scoped workspaces</p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Account Status
            </p>
            <div className="mt-2">
              <Badge tone={profile?.status === 'ACTIVE' ? 'emerald' : 'amber'}>
                {profile?.status ?? 'ACTIVE'}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-slate-500">Country: {profile?.countryCode ?? 'NG'}</p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Registered Resources
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">0</p>
            <p className="mt-1 text-xs text-slate-500">Active in Phase 5</p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Verified Recoveries
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">0</p>
            <p className="mt-1 text-xs text-slate-500">Evidence-backed only</p>
          </Card>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Building2,
              title: 'Create or Manage Organisation',
              desc: 'Set up an institutional, SME, or recovery partner workspace with ISO currency and country rules.',
              to: '/app/organisation',
            },
            {
              icon: Users,
              title: 'Invite Team Members',
              desc: 'Assign scoped organisation roles (Admin, Business Owner, Partner, Auditor).',
              to: '/app/users',
            },
            {
              icon: PlusCircle,
              title: 'Register Resources & Passports',
              desc: 'Resource intake, Digital Rebirth Passports, and custody events launch in Phase 5.',
              to: '/app/resources',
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
