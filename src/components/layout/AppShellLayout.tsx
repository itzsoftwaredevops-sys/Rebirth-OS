import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  FileSearch,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  QrCode,
  Recycle,
  Settings,
  Shield,
  ShoppingBag,
  Store,
  Users,
  X,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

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
  const [sidebarOpen, setSidebarOpen] = useState(false);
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

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
          <Link to="/app" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-white">
              <Recycle className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold text-slate-900">REBIRTH OS</span>
          </Link>
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-200 p-3">
          <label htmlFor="active-org-select" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Workspace
          </label>
          <select
            id="active-org-select"
            value={activeOrgId ?? ''}
            onChange={(e) => setActiveOrgId(e.target.value || null)}
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
          >
            <option value="">Personal Workspace</option>
            {memberships.map((m) => (
              <option key={m.organisation.id} value={m.organisation.id}>
                {m.organisation.name} ({m.membership.role})
              </option>
            ))}
          </select>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="Application navigation">
          {APP_NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-emerald-50 text-emerald-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}

          {isPlatformAdmin && (
            <div className="mt-4 border-t border-slate-200 pt-3">
              <NavLink
                to="/admin"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50"
              >
                <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Admin Portal</span>
              </NavLink>
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="mb-2 px-1">
            <p className="truncate text-xs font-semibold text-slate-900">
              {profile?.displayName ?? firebaseUser?.email}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {activeMembership ? activeMembership.membership.role : 'INDIVIDUAL_USER'}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => void signOut()}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                {activeMembership ? activeMembership.organisation.name : 'Personal Workspace'}
              </span>
              {activeMembership && (
                <Badge tone={activeMembership.organisation.verificationStatus === 'VERIFIED' ? 'emerald' : 'amber'}>
                  {activeMembership.organisation.verificationStatus}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {firebaseUser && !firebaseUser.emailVerified && (
              <Link
                to="/auth/verify-email"
                className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
              >
                Verify email
              </Link>
            )}
            <Link to="/" className="text-xs font-medium text-slate-600 hover:text-emerald-800">
              Public Site
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
