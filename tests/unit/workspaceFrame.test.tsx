import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import { AdminShellLayout } from '@/components/layout/AdminShellLayout';
import type { AuthContextValue } from '@/features/auth/AuthContext';

const mockUseAuth = vi.fn<() => AuthContextValue>();
const mockSetActiveOrgId = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue(undefined);

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

function setViewportDesktop(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    firebaseUser: { uid: 'u1', email: 'long.user.name@example.org', emailVerified: false } as AuthContextValue['firebaseUser'],
    profile: {
      uid: 'u1',
      displayName: 'Very Long Operator Display Name For Truncation Check',
      email: 'long.user.name@example.org',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'USER',
      status: 'ACTIVE',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
    memberships: [
      {
        organisation: {
          id: 'org-1',
          name: 'Byzantine Nexus Dutse Circular Electronics Hub Ltd',
          legalName: 'Byzantine Nexus Ltd',
          organisationType: 'SME',
          countryCode: 'NG',
          currencyCode: 'NGN',
          address: 'Dutse, Jigawa',
          verificationStatus: 'VERIFIED',
          createdByUid: 'u1',
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
        membership: {
          uid: 'u1',
          email: 'long.user.name@example.org',
          displayName: 'Operator',
          role: 'ORGANIZATION_ADMIN',
          membershipStatus: 'ACTIVE',
          joinedAt: '2026-12-01T00:00:00Z',
          invitedBy: 'u1',
        },
      },
    ],
    activeOrgId: null,
    activeMembership: null,
    loading: false,
    sessionError: null,
    isSuspended: false,
    isDeletionRequested: false,
    isPlatformAdmin: false,
    setActiveOrgId: mockSetActiveOrgId,
    refreshSession: vi.fn().mockResolvedValue(undefined),
    signOut: mockSignOut,
    ...overrides,
  };
}

describe('WorkspaceFrame, AppShellLayout, and AdminShellLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    setViewportDesktop(true);
    mockUseAuth.mockReturnValue(makeAuth());
  });

  it('starts collapsed, expands on hover, immediately collapses on unpin while hovered, and persists app/admin pin separately', () => {
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/app']}>
        <AppShellLayout><div>Dashboard</div></AppShellLayout>
      </MemoryRouter>,
    );

    const shell = container.querySelector('.rb-shell') as HTMLElement;
    const side = container.querySelector('.rb-side') as HTMLElement;
    const pin = screen.getByRole('button', { name: 'Pin navigation' });

    expect(shell.dataset.pinned).toBe('false');
    expect(shell.dataset.wide).toBe('false');

    // Pin expands and persists under app key
    fireEvent.click(pin);
    expect(shell.dataset.pinned).toBe('true');
    expect(shell.dataset.wide).toBe('true');
    expect(localStorage.getItem('rebirth.nav.app.pinned.v1')).toBe('1');
    expect(localStorage.getItem('rebirth.nav.admin.pinned.v1')).toBeNull();

    // Unpin collapses immediately even if pointer stays inside side
    fireEvent.pointerEnter(side);
    fireEvent.click(screen.getByRole('button', { name: 'Unpin navigation' }));
    expect(shell.dataset.pinned).toBe('false');
    expect(shell.dataset.wide).toBe('false');
    expect(localStorage.getItem('rebirth.nav.app.pinned.v1')).toBe('0');

    // Fresh pointer entry reopens overlay
    fireEvent.pointerEnter(side);
    expect(shell.dataset.wide).toBe('true');

    // Escape dismisses temporary expansion
    fireEvent.keyDown(shell, { key: 'Escape' });
    expect(shell.dataset.wide).toBe('false');
    unmount();

    // Admin keeps independent pin state and includes Interview Register
    localStorage.setItem('rebirth.nav.app.pinned.v1', '1');
    const admin = render(
      <MemoryRouter initialEntries={['/admin/interviews']}>
        <AdminShellLayout><div>Interviews</div></AdminShellLayout>
      </MemoryRouter>,
    );
    const adminShell = admin.container.querySelector('.rb-shell') as HTMLElement;
    expect(adminShell.dataset.pinned).toBe('false');
    expect(screen.getByRole('link', { name: 'Interview Register' })).toHaveAttribute('aria-current', 'page');
  });

  it('keeps working when localStorage throws', () => {
    const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    try {
      const { container } = render(
        <MemoryRouter initialEntries={['/app']}>
          <AppShellLayout><div>Content</div></AppShellLayout>
        </MemoryRouter>,
      );
      const shell = container.querySelector('.rb-shell') as HTMLElement;
      fireEvent.click(screen.getByRole('button', { name: 'Pin navigation' }));
      expect(shell.dataset.pinned).toBe('true');
    } finally {
      getSpy.mockRestore();
      setSpy.mockRestore();
    }
  });

  it('highlights only Register Resource on /app/resources/new and keeps My Resources active on resource detail', () => {
    const r1 = render(
      <MemoryRouter initialEntries={['/app/resources/new']}>
        <AppShellLayout><div>New</div></AppShellLayout>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Register Resource' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'My Resources' })).not.toHaveAttribute('aria-current');
    r1.unmount();

    render(
      <MemoryRouter initialEntries={['/app/resources/res-123']}>
        <AppShellLayout><div>Detail</div></AppShellLayout>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'My Resources' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Register Resource' })).not.toHaveAttribute('aria-current');
  });

  it('enforces role visibility, workspace switching, verify-email link, and mobile admin drawer focus/escape', () => {
    const r1 = render(
      <MemoryRouter initialEntries={['/app']}>
        <AppShellLayout><div>App</div></AppShellLayout>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link', { name: 'Admin Portal' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Verify email' })).toHaveAttribute('href', '/auth/verify-email');
    fireEvent.change(screen.getByLabelText('Active Workspace'), { target: { value: 'org-1' } });
    expect(mockSetActiveOrgId).toHaveBeenCalledWith('org-1');
    r1.unmount();

    // Admin portal visible to platform admin
    mockUseAuth.mockReturnValue(makeAuth({ isPlatformAdmin: true }));
    const r2 = render(
      <MemoryRouter initialEntries={['/app']}>
        <AppShellLayout><div>App</div></AppShellLayout>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Admin Portal' })).toBeInTheDocument();
    r2.unmount();

    // Mobile admin drawer
    setViewportDesktop(false);
    const r3 = render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminShellLayout><div>Admin</div></AdminShellLayout>} />
          <Route path="/admin/interviews" element={<AdminShellLayout><div>Interviews</div></AdminShellLayout>} />
        </Routes>
      </MemoryRouter>,
    );
    const openBtn = screen.getByRole('button', { name: 'Open navigation menu' });
    const side = r3.container.querySelector('.rb-side') as HTMLElement;
    expect(side.hasAttribute('inert')).toBe(true);
    fireEvent.click(openBtn);
    expect(side.getAttribute('role')).toBe('dialog');
    expect(side.getAttribute('aria-modal')).toBe('true');
    fireEvent.keyDown(r3.container.querySelector('.rb-shell')!, { key: 'Escape' });
    expect(side.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(openBtn);
  });
});
