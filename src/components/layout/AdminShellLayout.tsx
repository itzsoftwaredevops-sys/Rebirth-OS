import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  ClipboardList,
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
import { WorkspaceFrame } from './WorkspaceFrame';

const ADMIN_NAV = [
  { to: '/admin', label: 'Platform Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User Administration', icon: Users },
  { to: '/admin/organisations', label: 'Org Verification', icon: Building2 },
  { to: '/admin/partners', label: 'Partner Verification', icon: Handshake },
  { to: '/admin/marketplace', label: 'Marketplace Moderation', icon: Store },
  { to: '/admin/passports', label: 'Passport Review', icon: QrCode },
  { to: '/admin/impact', label: 'Impact Review', icon: ClipboardCheck },
  { to: '/admin/support', label: 'Support & Disputes', icon: LifeBuoy },
  { to: '/admin/interviews', label: 'Interview Register', icon: ClipboardList },
  { to: '/admin/transactions', label: 'Transaction Oversight', icon: ShoppingBag },
  { to: '/admin/audit', label: 'Global Audit History', icon: FileSearch },
  { to: '/admin/config', label: 'Platform Config', icon: Settings },
];

export function AdminShellLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceFrame
      area="admin"
      links={ADMIN_NAV}
      header={<strong>Platform Administration Console</strong>}
      footer={
        <Link aria-label="Back to App Workspace" to="/app">
          <Shield aria-hidden="true" />
          <span className="rb-label">Back to App Workspace</span>
        </Link>
      }
    >
      {children}
    </WorkspaceFrame>
  );
}
