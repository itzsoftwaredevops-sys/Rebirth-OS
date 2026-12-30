import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  FileSearch,
  Handshake,
  Info,
  LayoutDashboard,
  LogOut,
  Package,
  PlusCircle,
  QrCode,
  Settings,
  Shield,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/primitives';
import { formatEnumLabel } from '@/domain/displayLabels';
import { useAuth } from '@/features/auth/AuthContext';
import { WorkspaceFrame } from './WorkspaceFrame';

const APP_NAV = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/resources', label: 'My Resources', icon: Package },
  { to: '/app/resources/new', label: 'Register Resource', icon: PlusCircle },
  { to: '/app/passports', label: 'Rebirth Passports', icon: QrCode },
  { to: '/app/assessments', label: 'Assessment', icon: ClipboardCheck },
  { to: '/app/marketplace', label: 'Marketplace', icon: Store },
  { to: '/app/transactions', label: 'Orders & Transactions', icon: ShoppingBag },
  { to: '/app/recovery', label: 'Recovery Tracking', icon: Activity },
  { to: '/app/partners', label: 'Recovery Partners', icon: Handshake },
  { to: '/app/impact', label: 'Impact Analytics', icon: BarChart3 },
  { to: '/app/notifications', label: 'Notifications', icon: Bell },
  { to: '/app/organisation', label: 'Organisation', icon: Building2 },
  { to: '/app/users', label: 'User Management', icon: Users },
  { to: '/app/audit', label: 'Audit History', icon: FileSearch },
  { to: '/app/settings', label: 'Account Settings', icon: Settings },
];

export function AppShellLayout({ children }: { children: ReactNode }) {
  const {
    firebaseUser,
    profile,
    memberships,
    activeOrgId,
    activeMembership,
    isPlatformAdmin,
    setActiveOrgId,
    signOut,
  } = useAuth();

  const [showFullWorkspace, setShowFullWorkspace] = useState(false);

  const selectedWorkspaceLabel = activeMembership
    ? `${activeMembership.organisation.name} (${formatEnumLabel(activeMembership.membership.role)})`
    : 'Personal Workspace';

  useEffect(() => {
    setShowFullWorkspace(false);
  }, [activeOrgId]);

  return (
    <WorkspaceFrame
      area="app"
      links={
        isPlatformAdmin ? [...APP_NAV, { to: '/admin', label: 'Admin Portal', icon: Shield }] : APP_NAV
      }
      header={
        <>
          <div className="flex min-w-0 items-center gap-1.5">
            <select
              aria-label="Active Workspace"
              id="active-org-select"
              title={selectedWorkspaceLabel}
              aria-describedby={activeMembership ? 'active-org-full-name' : undefined}
              value={activeOrgId ?? ''}
              onChange={(e) => setActiveOrgId(e.target.value || null)}
            >
              <option value="">Personal Workspace</option>
              {memberships.map((m) => (
                <option key={m.organisation.id} value={m.organisation.id}>
                  {m.organisation.name} ({formatEnumLabel(m.membership.role)})
                </option>
              ))}
            </select>
            {activeMembership && (
              <button
                type="button"
                aria-label="Show full workspace name"
                aria-expanded={showFullWorkspace}
                aria-controls="active-org-full-name"
                onClick={() => setShowFullWorkspace((prev) => !prev)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <Info className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {activeMembership && (
            <Badge
              tone={activeMembership.organisation.verificationStatus === 'VERIFIED' ? 'emerald' : 'amber'}
              aria-label={`Organisation verification status: ${formatEnumLabel(activeMembership.organisation.verificationStatus)}`}
            >
              Org: {formatEnumLabel(activeMembership.organisation.verificationStatus)}
            </Badge>
          )}
          <div className="rb-actions">
            {firebaseUser !== null && firebaseUser.emailVerified === false && (
              <Link to="/auth/verify-email">Verify email</Link>
            )}
            <Link to="/">Public Site</Link>
          </div>
          {activeMembership && (
            <p
              id="active-org-full-name"
              className={
                showFullWorkspace
                  ? 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700'
                  : 'sr-only'
              }
            >
              {selectedWorkspaceLabel}
            </p>
          )}
        </>
      }
      footer={
        <>
          <div className="rb-label rb-person">
            <strong>{profile?.displayName ?? firebaseUser?.email}</strong>
            <div>{activeMembership?.membership.role ?? 'INDIVIDUAL_USER'}</div>
          </div>
          <button type="button" aria-label="Sign out" onClick={() => void signOut()}>
            <LogOut aria-hidden="true" />
            <span className="rb-label">Sign out</span>
          </button>
        </>
      }
    >
      {children}
    </WorkspaceFrame>
  );
}
