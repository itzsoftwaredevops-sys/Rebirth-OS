import { describe, expect, it } from 'vitest';
import {
  planPassportLockBackfill,
  planPassportLockBackfillFromInventory,
  type BackingResourceReference,
  type ExistingPassportLockRecord,
} from '@/domain/passportLockMigration';
import {
  scanPassportLockInventory,
  type CollectionPageFetcher,
  type InventoryCollectionName,
  type ScannedRawDocument,
} from '@/services/passportLockInventoryScanner';
import type { DigitalRebirthPassport } from '@/domain/types';

function makePassport(overrides: Partial<DigitalRebirthPassport> = {}): DigitalRebirthPassport {
  return {
    id: 'pass-1',
    resourceId: 'res-1',
    ownerUid: 'owner-1',
    organisationId: 'org-1',
    passportNumber: 'REB-NG-2026-000001',
    resourceTitle: 'Latitude 5420 Laptop',
    categoryId: 'computers-laptops',
    manufacturer: 'Dell',
    model: '5420',
    condition: 'MINOR_FAULT',
    currentStatus: 'REGISTERED',
    currentCustodianId: 'org-1',
    recoveryPartnerId: null,
    verificationLevel: 'RECORDED',
    finalOutcome: null,
    publicVisibility: 'PRIVATE',
    latestEventHash: 'h-0',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function makeLock(overrides: Partial<ExistingPassportLockRecord> = {}): ExistingPassportLockRecord {
  return {
    id: 'res-1',
    resourceId: 'res-1',
    passportId: 'pass-1',
    passportNumber: 'REB-NG-2026-000001',
    ownerUid: 'owner-1',
    organisationId: 'org-1',
    ...overrides,
  };
}

function makeResource(overrides: Partial<BackingResourceReference> = {}): BackingResourceReference {
  return {
    id: 'res-1',
    ownerUid: 'owner-1',
    organisationId: 'org-1',
    ...overrides,
  };
}

function makeMemoryPageFetcher(
  store: Record<InventoryCollectionName, ScannedRawDocument[]>,
): CollectionPageFetcher {
  return async (collectionName, cursor, pageSize) => {
    const sorted = [...store[collectionName]].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const startIdx = cursor ? sorted.findIndex((d) => d.id === cursor) + 1 : 0;
    if (cursor && startIdx === 0) {
      throw new Error(`Unknown cursor ${cursor}`);
    }
    const docs = sorted.slice(startIdx, startIdx + pageSize);
    const nextCursor = docs.length > 0 ? docs[docs.length - 1]!.id : null;
    const hasMore = startIdx + pageSize < sorted.length;
    return { docs, nextCursor, hasMore };
  };
}

describe('RT-MIG-1 Multi-lock conflict detection & bounded paginated scanner', () => {
  it('quarantines three locks referencing one resource without selecting an arbitrary winner and tracks accurate AUD-3B11-4 counts', () => {
    const plan = planPassportLockBackfill({
      passports: [makePassport({ id: 'p-multi-1', resourceId: 'res-3locks' })],
      existingLocks: [
        makeLock({ id: 'res-3locks', resourceId: 'res-3locks', passportId: 'p-multi-1' }),
        makeLock({ id: 'res-3locks', resourceId: 'res-3locks', passportId: 'p-multi-2' }),
        makeLock({ id: 'res-3locks', resourceId: 'res-3locks', passportId: 'p-multi-3' }),
      ],
      resources: [makeResource({ id: 'res-3locks' })],
    });

    expect(plan.alreadyLocked).toEqual([]);
    expect(plan.readyToBackfill).toEqual([]);
    expect(plan.quarantine.some((q) => q.category === 'DUPLICATE_LOCK_ID')).toBe(true);
    expect(plan.summary.duplicateLockIds).toBe(1);
    expect(plan.summary.duplicateLocks).toBe(3);
    expect(plan.summary.conflictingMappings).toBe(1);
    expect(plan.summary.quarantineCandidates).toBe(1);
    expect(plan.summary.safeBackfillCandidates).toBe(0);
  });

  it('accumulates all diagnostic breakdowns across simultaneous early-exit duplicate IDs and multi-resource conflicts', () => {
    const plan = planPassportLockBackfill({
      passports: [
        makePassport({ id: 'p-dup', resourceId: 'res-dup-1' }),
        makePassport({ id: 'p-dup', resourceId: 'res-dup-2' }),
        makePassport({ id: 'p-shared', resourceId: 'res-a' }),
        makePassport({ id: 'p-other', resourceId: 'res-mismatch-target' }),
      ],
      existingLocks: [
        makeLock({ id: 'res-3locks', resourceId: 'res-3locks', passportId: 'p-x1' }),
        makeLock({ id: 'res-3locks', resourceId: 'res-3locks', passportId: 'p-x2' }),
        makeLock({ id: 'res-a', resourceId: 'res-a', passportId: 'p-shared' }),
        makeLock({ id: 'res-b', resourceId: 'res-b', passportId: 'p-shared' }),
        makeLock({ id: 'res-mis', resourceId: 'res-mis', passportId: 'p-other' }),
      ],
      resources: [
        makeResource({ id: 'res-a' }),
        makeResource({ id: 'res-b' }),
        makeResource({ id: 'res-mis' }),
        makeResource({ id: 'res-mismatch-target' }),
      ],
    });

    expect(plan.readyToBackfill).toEqual([]);
    expect(plan.summary.duplicatePassportIds).toBe(1);
    expect(plan.summary.duplicateLockIds).toBe(1);
    expect(plan.summary.sharedPassportLocks).toBe(1);
    expect(plan.summary.crossResourceMismatches).toBe(1);
    expect(plan.summary.duplicateLocks).toBe(4);
    expect(plan.summary.conflictingMappings).toBe(5);
    expect(plan.summary.quarantineCandidates).toBe(5);
    expect(
      plan.quarantine.some(
        (q) =>
          q.category === 'PASSPORT_CLAIMED_BY_OTHER_RESOURCE_LOCK' &&
          q.resourceId === 'res-mismatch-target',
      ),
    ).toBe(true);
  });

  it('quarantines multiple distinct locks for one resource even if malformed id check is bypassed or passport is shared across locks', () => {
    const plan = planPassportLockBackfill({
      passports: [
        makePassport({ id: 'p-shared', resourceId: 'res-a' }),
        makePassport({ id: 'p-b', resourceId: 'res-b' }),
      ],
      existingLocks: [
        makeLock({ id: 'res-a', resourceId: 'res-a', passportId: 'p-shared' }),
        makeLock({ id: 'res-b', resourceId: 'res-b', passportId: 'p-shared' }),
      ],
      resources: [makeResource({ id: 'res-a' }), makeResource({ id: 'res-b' })],
    });

    expect(plan.alreadyLocked).toEqual([]);
    expect(plan.readyToBackfill).toEqual([]);
    expect(plan.quarantine.some((q) => q.category === 'PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS')).toBe(
      true,
    );
  });

  it('detects duplicate passports with an existing lock and cross-resource lock/passport mismatch', () => {
    const plan = planPassportLockBackfill({
      passports: [
        makePassport({ id: 'p-dup-1', resourceId: 'res-dup' }),
        makePassport({ id: 'p-dup-2', resourceId: 'res-dup' }),
        makePassport({ id: 'p-owner-1', resourceId: 'res-one' }),
        makePassport({ id: 'p-other-2', resourceId: 'res-two' }),
      ],
      existingLocks: [
        makeLock({ id: 'res-dup', resourceId: 'res-dup', passportId: 'p-dup-1' }),
        makeLock({ id: 'res-one', resourceId: 'res-one', passportId: 'p-other-2' }),
      ],
      resources: [
        makeResource({ id: 'res-dup' }),
        makeResource({ id: 'res-one' }),
        makeResource({ id: 'res-two' }),
      ],
    });

    expect(plan.alreadyLocked).toEqual([]);
    expect(plan.duplicateConflicts).toHaveLength(1);
    expect(plan.quarantine.map((q) => q.category)).toEqual(
      expect.arrayContaining([
        'DUPLICATE_PASSPORTS_WITH_EXISTING_LOCK',
        'LOCK_PASSPORT_RESOURCE_MISMATCH',
        'PASSPORT_CLAIMED_BY_OTHER_RESOURCE_LOCK',
      ]),
    );
    expect(
      plan.quarantine.find((q) => q.resourceId === 'res-two')?.category,
    ).toBe('PASSPORT_CLAIMED_BY_OTHER_RESOURCE_LOCK');
    // AUD-3B11-4 & AUD-3B13-3 fail-closed: neither res-one nor res-two enters readyToBackfill
    expect(plan.readyToBackfill.map((c) => c.resourceId)).toEqual([]);

    // Shuffled input determinism including res-two and duplicate lock IDs
    const shuffled = planPassportLockBackfill({
      passports: [
        makePassport({ id: 'p-other-2', resourceId: 'res-two' }),
        makePassport({ id: 'p-dup-2', resourceId: 'res-dup' }),
        makePassport({ id: 'p-owner-1', resourceId: 'res-one' }),
        makePassport({ id: 'p-dup-1', resourceId: 'res-dup' }),
      ],
      existingLocks: [
        makeLock({ id: 'res-one', resourceId: 'res-one', passportId: 'p-other-2' }),
        makeLock({ id: 'res-dup', resourceId: 'res-dup', passportId: 'p-dup-1' }),
      ],
      resources: [
        makeResource({ id: 'res-two' }),
        makeResource({ id: 'res-dup' }),
        makeResource({ id: 'res-one' }),
      ],
    });
    expect(shuffled).toEqual(plan);
  });

  it('detects conflicts spanning two bounded scanner pages cleanly', async () => {
    const fetchPage = makeMemoryPageFetcher({
      passports: [
        { id: 'p-01', data: makePassport({ id: 'p-01', resourceId: 'res-cross', createdAt: '2026-12-01T00:00:00Z' }) as unknown as Record<string, unknown> },
        { id: 'p-02', data: makePassport({ id: 'p-02', resourceId: 'res-clean' }) as unknown as Record<string, unknown> },
        { id: 'p-03', data: makePassport({ id: 'p-03', resourceId: 'res-cross', createdAt: '2026-12-02T00:00:00Z' }) as unknown as Record<string, unknown> },
      ],
      resourcePassportLocks: [],
      resources: [
        { id: 'res-clean', data: makeResource({ id: 'res-clean' }) as unknown as Record<string, unknown> },
        { id: 'res-cross', data: makeResource({ id: 'res-cross' }) as unknown as Record<string, unknown> },
      ],
    });

    const scan = await scanPassportLockInventory({ fetchPage, pageSize: 2 });
    expect(scan.completed).toBe(true);
    expect(scan.status).toBe('COMPLETE');
    expect(scan.collections.passports.pagesProcessed).toBe(2);
    expect(scan.collections.passports.documentsScanned).toBe(3);
    expect(scan.plan.duplicateConflicts).toHaveLength(1);
    expect(scan.plan.duplicateConflicts[0]?.resourceId).toBe('res-cross');
    expect(scan.plan.readyToBackfill.map((r) => r.resourceId)).toEqual(['res-clean']);
  });

  it('aborts with FAILED_REPEATED_CURSOR and zero backfill candidates on repeated cursors', async () => {
    const fetchPage: CollectionPageFetcher = async (col) => {
      if (col === 'passports') {
        return {
          docs: [{ id: 'p-1', data: makePassport({ id: 'p-1', resourceId: 'res-1' }) as unknown as Record<string, unknown> }],
          nextCursor: 'stuck-cursor',
          hasMore: true,
        };
      }
      return { docs: [], nextCursor: null, hasMore: false };
    };

    const scan = await scanPassportLockInventory({ fetchPage, pageSize: 1 });
    expect(scan.completed).toBe(false);
    expect(scan.status).toBe('INCOMPLETE');
    expect(scan.collections.passports.repeatedCursorDetected).toBe(true);
    expect(scan.collections.passports.status).toBe('FAILED_REPEATED_CURSOR');
    expect(scan.plan.eligibleForBackfill).toBe(false);
    expect(scan.plan.readyToBackfill).toEqual([]);
    expect(scan.plan.quarantine[0]?.category).toBe('INCOMPLETE_INVENTORY');
  });

  it('distinguishes complete empty collections from failed page retrieval', async () => {
    const emptyScan = await scanPassportLockInventory({
      fetchPage: makeMemoryPageFetcher({ passports: [], resourcePassportLocks: [], resources: [] }),
      pageSize: 50,
    });
    expect(emptyScan.completed).toBe(true);
    expect(emptyScan.status).toBe('COMPLETE_EMPTY');
    expect(emptyScan.totalDocumentsScanned).toBe(0);
    expect(emptyScan.collections.passports.emptyCollection).toBe(true);
    expect(emptyScan.plan.eligibleForBackfill).toBe(true);
    expect(emptyScan.plan.readyToBackfill).toEqual([]);

    const failingScan = await scanPassportLockInventory({
      fetchPage: async (col, cursor) => {
        if (col === 'passports' && cursor === 'p-1') {
          throw new Error('network timeout on page 2');
        }
        if (col === 'passports') {
          return {
            docs: [{ id: 'p-1', data: makePassport({ id: 'p-1', resourceId: 'res-1' }) as unknown as Record<string, unknown> }],
            nextCursor: 'p-1',
            hasMore: true,
          };
        }
        return { docs: [], nextCursor: null, hasMore: false };
      },
      pageSize: 1,
    });

    expect(failingScan.completed).toBe(false);
    expect(failingScan.status).toBe('INCOMPLETE');
    expect(failingScan.failedPages).toBe(1);
    expect(failingScan.collections.passports.lastCursor).toBe('p-1');
    expect(failingScan.collections.passports.status).toBe('INCOMPLETE_ERROR');
    expect(failingScan.plan.eligibleForBackfill).toBe(false);
    expect(failingScan.plan.readyToBackfill).toEqual([]);
  });

  it('refuses incomplete inventories directly in planPassportLockBackfillFromInventory()', () => {
    const partialPlan = planPassportLockBackfillFromInventory({
      completed: false,
      failedPages: 1,
      skippedRecords: 0,
      error: 'Page 4 aborted',
      passports: [makePassport({ id: 'p-ok', resourceId: 'res-ok' })],
      existingLocks: [],
      resources: [makeResource({ id: 'res-ok' })],
    });
    expect(partialPlan.inventoryComplete).toBe(false);
    expect(partialPlan.eligibleForBackfill).toBe(false);
    expect(partialPlan.readyToBackfill).toEqual([]);
    expect(partialPlan.quarantine[0]?.category).toBe('INCOMPLETE_INVENTORY');
  });

  it('handles malformed records, large multi-page datasets, and guarantees deterministic identical scans', async () => {
    const total = 260;
    const passportDocs: ScannedRawDocument[] = [];
    const lockDocs: ScannedRawDocument[] = [];
    const resourceDocs: ScannedRawDocument[] = [];

    for (let i = 0; i < total; i += 1) {
      const idx = String(i).padStart(3, '0');
      const pid = `p-${idx}`;
      const rid = `res-${idx}`;
      resourceDocs.push({ id: rid, data: makeResource({ id: rid }) as unknown as Record<string, unknown> });
      if (i === 5) {
        passportDocs.push({
          id: pid,
          data: makePassport({ id: pid, resourceId: '   ' }) as unknown as Record<string, unknown>,
        });
      } else {
        passportDocs.push({
          id: pid,
          data: makePassport({ id: pid, resourceId: rid, passportNumber: `REB-${idx}` }) as unknown as Record<string, unknown>,
        });
      }
      if (i % 2 === 0 && i !== 6) {
        lockDocs.push({
          id: rid,
          data: makeLock({ id: rid, resourceId: rid, passportId: pid }) as unknown as Record<string, unknown>,
        });
      }
    }

    const runA = await scanPassportLockInventory({
      fetchPage: makeMemoryPageFetcher({
        passports: passportDocs,
        resourcePassportLocks: lockDocs,
        resources: resourceDocs,
      }),
      pageSize: 50,
    });
    const runB = await scanPassportLockInventory({
      fetchPage: makeMemoryPageFetcher({
        passports: [...passportDocs].reverse(),
        resourcePassportLocks: [...lockDocs].reverse(),
        resources: [...resourceDocs].reverse(),
      }),
      pageSize: 50,
    });

    expect(runA.completed).toBe(true);
    expect(runA.collections.passports.pagesProcessed).toBe(6);
    expect(runA.totalDocumentsScanned).toBe(passportDocs.length + lockDocs.length + resourceDocs.length);
    expect(runA.plan).toEqual(runB.plan);
    expect(runA.plan.summary.malformedRecords).toBe(1);
    expect(runA.plan.malformedRecords[0]?.category).toBe('MALFORMED_PASSPORT_RECORD');
    expect(runA.plan.summary.safeBackfillCandidates).toBe(130);
    expect(runA.plan.alreadyLocked).toHaveLength(129);
  });
});
