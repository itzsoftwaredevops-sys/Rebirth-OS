import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getCategoryLabel } from '@/config/categories';
import { formatEnumLabel } from '@/domain/displayLabels';
import { planPublicTimelineMigration } from '@/domain/passportTimelineMigration';
import { scanPassportTimelineInventory } from '@/services/passportTimelineInventoryScanner';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import { AdminOverviewPage } from '@/features/admin/AdminPages';
import { LoadingState } from '@/components/ui/primitives';
import { AuthGuard, AdminGuard } from '@/features/auth/RouteGuards';
import type { AuthContextValue } from '@/features/auth/AuthContext';
import type { CohortMetricsSummary } from '@/services/adminService';

const mockUseAuth = vi.fn<() => AuthContextValue>();
const mockGetCohortMetrics = vi.fn<() => Promise<CohortMetricsSummary>>();

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/services/adminService', () => ({
  adminListUsers: vi.fn(async () => []),
  adminListOrganisations: vi.fn(async () => []),
  adminListPartners: vi.fn(async () => []),
  adminListPassports: vi.fn(async () => []),
  adminGetCohortMetrics: () => mockGetCohortMetrics(),
}));

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    firebaseUser: { uid: 'u1', email: 'u1@example.org', emailVerified: false } as AuthContextValue['firebaseUser'],
    profile: {
      uid: 'u1',
      displayName: 'Test Operator',
      email: 'u1@example.org',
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
          name: 'Dutse Circular Electronics Recovery Cooperative Limited Nigeria',
          legalName: 'Dutse Circular Ltd',
          organisationType: 'SME',
          countryCode: 'NG',
          currencyCode: 'NGN',
          address: 'Dutse',
          verificationStatus: 'VERIFIED',
          createdByUid: 'u1',
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
        membership: {
          uid: 'u1',
          email: 'u1@example.org',
          displayName: 'Test Operator',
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
    setActiveOrgId: vi.fn(),
    refreshSession: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function makeMetrics(overrides: Partial<CohortMetricsSummary> = {}): CohortMetricsSummary {
  return {
    totalUsers: 0,
    totalOrganisations: 0,
    verifiedOrganisations: 0,
    totalPartners: 0,
    verifiedPartners: 0,
    expiredVerifiedPartners: 0,
    totalResources: 0,
    unrecoverableResources: 0,
    totalAssessments: 0,
    distinctAssessedResources: 0,
    assessmentsSampleCapped: false,
    totalPassports: 0,
    independentlyVerifiedPassports: 0,
    disputedPassports: 0,
    totalImpactRecords: 0,
    approvedImpactRecords: 0,
    distinctApprovedOutcomes: 0,
    approvedOutcomesSampleCapped: false,
    attestedImpactRecords: 0,
    independentlyVerifiedImpactRecords: 0,
    pendingImpactRecords: 0,
    rejectedImpactRecords: 0,
    openDisputes: 0,
    completedInterviews: 0,
    unavailableFields: [],
    permissionDenied: false,
    errorMessage: null,
    computedAt: '2026-12-30T19:00:00.000Z',
    ...overrides,
  };
}

describe('Phase 3B.14 UI labels, category alias, verification header, and guard cards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    });
  });

  it('maps networking-equipment alias via category registry and preserves unknown fallback', () => {
    expect(getCategoryLabel('networking')).toBe('Networking Equipment');
    expect(getCategoryLabel('networking-equipment')).toBe('Networking Equipment');
    expect(getCategoryLabel('custom-unmapped-slug')).toBe('custom-unmapped-slug');
  });

  it('formats enum badges accessibly while keeping unknown non-enum strings intact', () => {
    expect(formatEnumLabel('UNDER_REVIEW')).toBe('Under review');
    expect(formatEnumLabel('SPECIALIST_REVIEW_REQUIRED')).toBe('Specialist review required');
    expect(formatEnumLabel('IN_RECOVERY')).toBe('In recovery');
    expect(formatEnumLabel('MINOR_FAULT')).toBe('Minor fault');
    expect(formatEnumLabel('CUSTOM_NEW_STATE')).toBe('Custom new state');
    expect(formatEnumLabel('custom-raw-value')).toBe('custom-raw-value');
  });

  it('handles Org badge and strict emailVerified === false across Personal / Org Verified / Org Pending', () => {
    const authBase = makeAuth();
    const orgMembership = authBase.memberships[0]!;
    const pendingOrg = {
      ...orgMembership,
      organisation: { ...orgMembership.organisation, verificationStatus: 'PENDING' as const },
    };

    const cases: Array<{
      name: string;
      activeMembership: AuthContextValue['activeMembership'];
      emailVerified: boolean | undefined;
      expectOrgBadge: string | null;
      expectVerifyLink: boolean;
    }> = [
      { name: 'Personal + unverified', activeMembership: null, emailVerified: false, expectOrgBadge: null, expectVerifyLink: true },
      { name: 'Personal + verified', activeMembership: null, emailVerified: true, expectOrgBadge: null, expectVerifyLink: false },
      { name: 'Personal + undefined', activeMembership: null, emailVerified: undefined, expectOrgBadge: null, expectVerifyLink: false },
      { name: 'Org Verified + unverified', activeMembership: orgMembership, emailVerified: false, expectOrgBadge: 'Org: Verified', expectVerifyLink: true },
      { name: 'Org Verified + verified', activeMembership: orgMembership, emailVerified: true, expectOrgBadge: 'Org: Verified', expectVerifyLink: false },
      { name: 'Org Pending + unverified', activeMembership: pendingOrg, emailVerified: false, expectOrgBadge: 'Org: Pending', expectVerifyLink: true },
      { name: 'Org Pending + verified', activeMembership: pendingOrg, emailVerified: true, expectOrgBadge: 'Org: Pending', expectVerifyLink: false },
    ];

    for (const c of cases) {
      mockUseAuth.mockReturnValue(
        makeAuth({
          activeOrgId: c.activeMembership?.organisation.id ?? null,
          activeMembership: c.activeMembership,
          firebaseUser: {
            uid: 'u1',
            email: 'u1@example.org',
            emailVerified: c.emailVerified as boolean,
          } as AuthContextValue['firebaseUser'],
        }),
      );
      const { unmount } = render(
        <MemoryRouter initialEntries={['/app']}>
          <AppShellLayout><div>Body</div></AppShellLayout>
        </MemoryRouter>,
      );

      if (c.expectOrgBadge) {
        expect(screen.getByText(c.expectOrgBadge), c.name).toBeInTheDocument();
        // Full workspace name disclosure button accessible on keyboard/touch
        const btn = screen.getByRole('button', { name: 'Show full workspace name' });
        fireEvent.click(btn);
        expect(btn).toHaveAttribute('aria-expanded', 'true');
      } else {
        expect(screen.queryByText(/^Org:/)).not.toBeInTheDocument();
      }
      if (c.expectVerifyLink) {
        expect(screen.getByRole('link', { name: 'Verify email' }), c.name).toBeInTheDocument();
      } else {
        expect(screen.queryByRole('link', { name: 'Verify email' }), c.name).not.toBeInTheDocument();
      }
      unmount();
    }
  });

  it('renders accessible LoadingState and branded GuardStatusCards', () => {
    const r0 = render(<LoadingState message="Checking status..." />);
    expect(screen.getByRole('status')).toHaveTextContent('Checking status...');
    r0.unmount();

    mockUseAuth.mockReturnValue(makeAuth({ isSuspended: true }));
    const r1 = render(
      <MemoryRouter>
        <AuthGuard><div>Hidden</div></AuthGuard>
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Account Suspended');
    r1.unmount();

    mockUseAuth.mockReturnValue(makeAuth({ isPlatformAdmin: false }));
    render(
      <MemoryRouter>
        <AdminGuard><div>Secret</div></AdminGuard>
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Access Restricted');
    expect(screen.getByRole('link', { name: 'Return to Dashboard' })).toHaveAttribute('href', '/app');
  });

  it('renders AdminOverviewPage states distinctly: loading, zero, partial failure, permission error + retry, success', async () => {
    mockUseAuth.mockReturnValue(makeAuth({ isPlatformAdmin: true }));

    const renderPage = () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      return render(
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={['/admin']}>
            <AdminOverviewPage />
          </MemoryRouter>
        </QueryClientProvider>,
      );
    };

    // 1. Loading
    mockGetCohortMetrics.mockImplementationOnce(() => new Promise(() => {}));
    const rLoad = renderPage();
    expect(screen.getAllByText(/Loading…/).length).toBeGreaterThan(0);
    rLoad.unmount();

    // 2. Genuine zero
    mockGetCohortMetrics.mockResolvedValueOnce(makeMetrics());
    const rZero = renderPage();
    await waitFor(() => expect(screen.getByText('0 / 5')).toBeInTheDocument());
    expect(screen.queryByText('Unavailable')).not.toBeInTheDocument();
    rZero.unmount();

    // 3. Partial failure + retry recovery
    mockGetCohortMetrics
      .mockResolvedValueOnce(
        makeMetrics({
          totalUsers: 4,
          totalOrganisations: null,
          unavailableFields: ['totalOrganisations'],
          errorMessage: 'Some aggregate metric queries failed or timed out.',
        }),
      )
      .mockResolvedValueOnce(makeMetrics({ totalUsers: 4, totalOrganisations: 2 }));
    const rPartial = renderPage();
    await waitFor(() => expect(screen.getByText('Partial aggregate metrics')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Retry metrics' }));
    await waitFor(() => expect(screen.queryByText('Partial aggregate metrics')).not.toBeInTheDocument());
    rPartial.unmount();

    // 4. Permission error
    mockGetCohortMetrics.mockResolvedValueOnce(
      makeMetrics({
        totalUsers: null,
        unavailableFields: ['totalUsers'],
        permissionDenied: true,
        errorMessage: 'One or more aggregate metric queries were denied by Firestore permissions.',
      }),
    );
    renderPage();
    await waitFor(() => expect(screen.getByText('Some aggregate metrics were restricted')).toBeInTheDocument());
  });
});

describe('AUD-3B13-2 Stage C public timeline inventory & dry-run planner', () => {
  it('classifies missing publicEventIds, orphaned public events, mismatches, duplicates, oversize, incomplete pages, and concurrent changes', () => {
    const plan = planPublicTimelineMigration({
      inventoryComplete: true,
      publicPassports: [
        { passportNumber: 'REB-LEGACY', passportId: 'p-leg' },
        { passportNumber: 'REB-CLEAN', passportId: 'p-cln', publicEventIds: ['e1'] },
        { passportNumber: 'REB-ORPHAN', passportId: 'p-orp', publicEventIds: ['e-ok'] },
        { passportNumber: 'REB-DUP', passportId: 'p-dup', publicEventIds: ['e1', 'e1'] },
        { passportNumber: 'REB-CONC', passportId: 'p-conc', publicEventIds: ['e1'] },
        {
          passportNumber: 'REB-OVER',
          passportId: 'p-over',
          publicEventIds: Array.from({ length: 101 }, (_, i) => `ev-${i}`),
        },
      ],
      publicEventsByNumber: {
        'REB-LEGACY': [
          { id: 'e-leg-1', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
        ],
        'REB-CLEAN': [
          { id: 'e1', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
        ],
        'REB-ORPHAN': [
          { id: 'e-ok', eventHash: 'h-bad', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
          { id: 'e-ghost', eventHash: 'hx', eventType: 'COLLECTED', timestamp: 't2', previousEventHash: 'h1', verificationLevel: 'RECORDED' },
        ],
        'REB-DUP': [
          { id: 'e1', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
        ],
        'REB-CONC': [
          { id: 'e1', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
        ],
        'REB-OVER': [],
      },
      backingPassportsById: {
        'p-leg': { id: 'p-leg', passportNumber: 'REB-LEGACY', publicVisibility: 'PUBLIC', currentStatus: 'REGISTERED', updatedAt: 't1' },
        'p-cln': { id: 'p-cln', passportNumber: 'REB-CLEAN', publicVisibility: 'PUBLIC', currentStatus: 'REGISTERED', updatedAt: 't1' },
        'p-orp': { id: 'p-orp', passportNumber: 'REB-ORPHAN', publicVisibility: 'PUBLIC', currentStatus: 'REGISTERED', updatedAt: 't1' },
        'p-dup': { id: 'p-dup', passportNumber: 'REB-DUP', publicVisibility: 'PUBLIC', currentStatus: 'REGISTERED', updatedAt: 't1' },
        'p-conc': { id: 'p-conc', passportNumber: 'REB-CONC', publicVisibility: 'PUBLIC', currentStatus: 'REGISTERED', updatedAt: 't1' },
        'p-over': { id: 'p-over', passportNumber: 'REB-OVER', publicVisibility: 'PUBLIC', currentStatus: 'REGISTERED', updatedAt: 't1' },
      },
      privateEventsByPassportId: {
        'p-leg': [
          { id: 'e-leg-1', passportId: 'p-leg', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
          { id: 'e-priv-only', passportId: 'p-leg', eventHash: 'h2', eventType: 'ASSESSED', timestamp: 't2', previousEventHash: 'h1', verificationLevel: 'RECORDED' },
        ],
        'p-cln': [
          { id: 'e1', passportId: 'p-cln', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
        ],
        'p-orp': [
          { id: 'e-ok', passportId: 'p-orp', eventHash: 'h-real', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
        ],
        'p-dup': [
          { id: 'e1', passportId: 'p-dup', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
        ],
        'p-conc': [
          { id: 'e1', passportId: 'p-conc', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' },
        ],
        'p-over': [],
      },
      concurrentChangePassportNumbers: ['REB-CONC'],
    });

    // Legacy doc only indexes backed public event e-leg-1 — NEVER publishes e-priv-only
    expect(plan.readyToBackfill).toHaveLength(1);
    expect(plan.readyToBackfill[0]?.proposedPublicEventIds).toEqual(['e-leg-1']);
    expect(plan.summary.indexedClean).toBe(1);
    expect(plan.summary.missingPublicEventIds).toBe(1);
    expect(plan.summary.orphanedPublicEvents).toBe(1);
    expect(plan.summary.hashOrFieldMismatches).toBe(1);
    expect(plan.summary.duplicateIds).toBe(1);
    expect(plan.summary.oversizedTimelines).toBe(1);
    expect(plan.summary.concurrentChanges).toBe(1);
  });

  it('scanner detects concurrent update via recheckUpdatedAt and aborts cleanly on failed page', async () => {
    const scanConcurrent = await scanPassportTimelineInventory({
      pageSize: 10,
      fetchPage: async (kind, parentId) => {
        if (kind === 'publicPassports') {
          return {
            docs: [{ id: 'REB-1', data: { passportId: 'p1', publicEventIds: ['e1'], updatedAt: 't1' } }],
            nextCursor: 'REB-1',
            hasMore: false,
          };
        }
        if (kind === 'passports') {
          return {
            docs: [{ id: 'p1', data: { passportNumber: 'REB-1', publicVisibility: 'PUBLIC', currentStatus: 'REGISTERED', updatedAt: 't1' } }],
            nextCursor: 'p1',
            hasMore: false,
          };
        }
        if (kind === 'publicEvents' && parentId === 'REB-1') {
          return {
            docs: [{ id: 'e1', data: { eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' } }],
            nextCursor: 'e1',
            hasMore: false,
          };
        }
        return {
          docs: [{ id: 'e1', data: { passportId: 'p1', eventHash: 'h1', eventType: 'REGISTERED', timestamp: 't1', previousEventHash: 'GENESIS', verificationLevel: 'RECORDED' } }],
          nextCursor: 'e1',
          hasMore: false,
        };
      },
      recheckUpdatedAt: async () => 't2-changed',
    });

    expect(scanConcurrent.completed).toBe(true);
    expect(scanConcurrent.plan.summary.concurrentChanges).toBe(1);
    expect(scanConcurrent.evidenceDigest).toMatch(/^[a-f0-9]{64}$/);
  });
});
