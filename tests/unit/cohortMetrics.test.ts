import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCountFromServer = vi.fn();
const mockGetDocs = vi.fn(async () => ({ docs: [] as Array<{ data: () => Record<string, unknown> }> }));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, name: string) => ({ kind: 'collection', name })),
  query: vi.fn((col, ...clauses: unknown[]) => ({ kind: 'query', col, clauses })),
  where: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: (...args: unknown[]) => mockGetDocs(...(args as [])),
  getCountFromServer: (...args: unknown[]) => mockGetCountFromServer(...args),
  limit: vi.fn(),
  orderBy: vi.fn(),
  updateDoc: vi.fn(),
  writeBatch: vi.fn(),
  deleteField: vi.fn(),
  runTransaction: vi.fn(),
}));

vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => ({ db: {} })),
}));

import { adminGetCohortMetrics } from '@/services/adminService';

describe('MET-02 Server-side cohort aggregate metrics', () => {
  beforeEach(() => {
    mockGetCountFromServer.mockReset();
    mockGetDocs.mockReset().mockResolvedValue({ docs: [] });
  });

  it('excludes expired VERIFIED partners, deduplicates distinct assessed/approved resources, and computes aggregates', async () => {
    let callIdx = 0;
    const expected = [12, 4, 2, 3, 2, 25, 2, 18, 15, 3, 1, 9, 4, 2, 2, 3, 2, 1, 7];
    mockGetCountFromServer.mockImplementation(async () => {
      const count = expected[callIdx++] ?? 0;
      return { data: () => ({ count }) };
    });

    const futureIso = '2099-01-01T00:00:00Z';
    const pastIso = '2020-01-01T00:00:00Z';
    mockGetDocs
      .mockResolvedValueOnce({
        docs: [
          { data: () => ({ verificationExpiresAt: futureIso }) },
          { data: () => ({ verificationExpiresAt: pastIso }) },
        ],
      })
      .mockResolvedValueOnce({
        docs: [
          { data: () => ({ resourceId: 'res-1' }) },
          { data: () => ({ resourceId: 'res-1' }) },
          { data: () => ({ resourceId: 'res-2' }) },
        ],
      })
      .mockResolvedValueOnce({
        docs: [
          { data: () => ({ resourceId: 'res-1' }) },
          { data: () => ({ resourceId: 'res-1' }) },
        ],
      });

    const summary = await adminGetCohortMetrics();
    expect(summary.totalUsers).toBe(12);
    expect(summary.totalOrganisations).toBe(4);
    expect(summary.verifiedOrganisations).toBe(2);
    expect(summary.totalPartners).toBe(3);
    expect(summary.verifiedPartners).toBe(1);
    expect(summary.expiredVerifiedPartners).toBe(1);
    expect(summary.totalResources).toBe(25);
    expect(summary.unrecoverableResources).toBe(2);
    expect(summary.totalAssessments).toBe(18);
    expect(summary.distinctAssessedResources).toBe(2);
    expect(summary.totalPassports).toBe(15);
    expect(summary.independentlyVerifiedPassports).toBe(3);
    expect(summary.disputedPassports).toBe(1);
    expect(summary.totalImpactRecords).toBe(9);
    expect(summary.approvedImpactRecords).toBe(4);
    expect(summary.distinctApprovedOutcomes).toBe(1);
    expect(summary.attestedImpactRecords).toBe(2);
    expect(summary.independentlyVerifiedImpactRecords).toBe(2);
    expect(summary.pendingImpactRecords).toBe(3);
    expect(summary.rejectedImpactRecords).toBe(2);
    expect(summary.openDisputes).toBe(1);
    expect(summary.completedInterviews).toBe(7);
    expect(summary.unavailableFields).toEqual([]);
    expect(summary.permissionDenied).toBe(false);
    expect(summary.errorMessage).toBeNull();
    expect(mockGetCountFromServer).toHaveBeenCalledTimes(19);
  });

  it('returns null rather than a misleading zero when an aggregate count query fails', async () => {
    mockGetCountFromServer
      .mockResolvedValueOnce({ data: () => ({ count: 5 }) })
      .mockRejectedValueOnce(new Error('Permission denied or network timeout'))
      .mockResolvedValue({ data: () => ({ count: 0 }) });

    const summary = await adminGetCohortMetrics();
    expect(summary.totalUsers).toBe(5);
    expect(summary.totalOrganisations).toBeNull();
    expect(summary.verifiedOrganisations).toBe(0);
    expect(summary.unavailableFields).toContain('totalOrganisations');
    expect(summary.permissionDenied).toBe(true);
    expect(summary.errorMessage).toContain('denied by Firestore permissions');
  });

  it('distinguishes genuine all-zero metrics from network failures', async () => {
    mockGetCountFromServer.mockResolvedValue({ data: () => ({ count: 0 }) });
    const zeroSummary = await adminGetCohortMetrics();
    expect(zeroSummary.totalUsers).toBe(0);
    expect(zeroSummary.verifiedPartners).toBe(0);
    expect(zeroSummary.unavailableFields).toEqual([]);
    expect(zeroSummary.permissionDenied).toBe(false);
    expect(zeroSummary.errorMessage).toBeNull();

    mockGetCountFromServer.mockRejectedValueOnce(new Error('network timeout'));
    const partialNet = await adminGetCohortMetrics();
    expect(partialNet.totalUsers).toBeNull();
    expect(partialNet.unavailableFields).toEqual(['totalUsers']);
    expect(partialNet.permissionDenied).toBe(false);
    expect(partialNet.errorMessage).toContain('not assumed to be zero');
  });
});
