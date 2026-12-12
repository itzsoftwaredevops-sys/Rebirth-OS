import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  FileSearch,
  Handshake,
  LayoutDashboard,
  LifeBuoy,
  QrCode,
  Settings,
  Shield,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ADMIN_NAV = [
  { to: '/admin', label: 'Platform Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User Administration', icon: Users },
  { to: '/admin/organisations', label: 'Org Verification', icon: Building2 },
  { to: '/admin/partners', label: 'Partner Verification', icon: Handshake },
  { to: '/admin/marketplace', label: 'Marketplace Moderation', icon: Store },
  { to: '/admin/passports', label: 'Passport Review', icon: QrCode },
  { to: '/admin/impact', label: 'Impact Review', icon: ClipboardCheck },
  { to: '/admin/support', label: 'Support & Disputes', icon: LifeBuoy },
  { to: '/admin/transactions', label: 'Transaction Oversight', icon: ShoppingBag },
  { to: '/admin/audit', label: 'Global Audit History', icon: FileSearch },
  { to: '/admin/config', label: 'Platform Config', icon: Settings },
];

export function AdminShellLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 lg:flex">
        <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-4">
          <Shield className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          <span className="text-sm font-semibold">REBIRTH OS Admin</span>
        </div>
        <nav className="flex-1 space-y-1 p-3" aria-label="Administrative navigation">
          {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium',
                  isActive
                    ? 'bg-emerald-800 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-800 p-3">
          <Link
            to="/app"
            className="block rounded-lg bg-slate-800 px-3 py-2 text-center text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            Back to App Workspace
          </Link>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="border-b border-slate-200 bg-white px-6 py-3.5">
          <p className="text-sm font-semibold text-slate-900">Platform Administration Console</p>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
