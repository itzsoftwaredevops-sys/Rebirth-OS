import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  planPassportLockBackfill,
  type BackingResourceReference,
  type ExistingPassportLockRecord,
} from '@/domain/passportLockMigration';
import type { DigitalRebirthPassport, ResourceRecord } from '@/domain/types';

const mockBatchOps = {
  set: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  commit: vi.fn(),
};

let mockLiveDocs: Record<string, Record<string, unknown> | undefined> = {};

const mockTxOps = {
  get: vi.fn(async (ref: { path: string }) => {
    const data = mockLiveDocs[ref.path];
    return {
      id: ref.path.split('/').pop() ?? 'doc-id',
      exists: () => Boolean(data),
      data: () => data,
    };
  }),
  set: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};

let idCounter = 0;

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  doc: vi.fn((arg1, ...segments: string[]) => {
    if (segments.length === 0 && arg1?.path) {
      idCounter += 1;
      return { path: `${arg1.path}/auto-${idCounter}`, id: `auto-${idCounter}` };
    }
    const full = segments.join('/');
    return { path: full, id: full.split('/').pop() ?? 'doc-id' };
  }),
  getDoc: vi.fn(async (ref: { path: string }) => {
    const data = mockLiveDocs[ref.path];
    return {
      id: ref.path.split('/').pop() ?? 'doc-id',
      exists: () => Boolean(data),
      data: () => data,
    };
  }),
  getDocs: vi.fn(async (q: { path?: string; docsOverride?: Array<{ id: string; data: Record<string, unknown> }> }) => {
    const prefix = q?.path;
    if (prefix) {
      const matched = Object.entries(mockLiveDocs)
        .filter(([k, v]) => Boolean(v) && k.startsWith(`${prefix}/`))
        .map(([k, v]) => ({ id: k.split('/').pop() ?? 'ev', data: () => v! }));
      return { docs: matched };
    }
    return { docs: [] };
  }),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn((col: { path: string }) => col),
  where: vi.fn(),
  writeBatch: vi.fn(() => mockBatchOps),
  runTransaction: vi.fn(async (_db, fn: (tx: typeof mockTxOps) => Promise<unknown>) =>
    fn(mockTxOps),
  ),
}));

vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => ({ db: {} })),
}));

import {
  PassportConflictError,
  appendCustodyEvent,
  getPassportLockForResource,
  getPublicPassportByNumber,
  issuePassportForResource,
  togglePassportVisibility,
} from '@/services/passportService';

describe('Atomic Digital Rebirth Passport operations', () => {
  const sampleResource: ResourceRecord = {
    id: 'res-1',
    ownerUid: 'owner-1',
    organisationId: 'org-1',
    categoryId: 'computers-laptops',
    title: 'Dell Latitude 5420',
    description: 'Corporate laptop assessed for repair.',
    manufacturer: 'Dell',
    model: '5420',
    condition: 'MINOR_FAULT',
    approximateAgeYears: 4,
    quantity: 1,
    estimatedWeightGrams: 1400,
    measuredWeightGrams: null,
    countryCode: 'NG',
    region: 'Jigawa',
    city: 'Dutse',
    recoveryPreference: 'REPAIR',
    ownershipDeclared: true,
    evidenceReferences: [{ label: 'Tag', referenceType: 'DOCUMENT_REF', uriOrRef: 'doc://tag-1', capturedAt: '2026-12-12T00:00:00Z' }],
    contactPreferences: { allowInAppMessages: true },
    consentAcceptedAt: '2026-12-12T00:00:00Z',
    lifecycleStatus: 'ASSESSED',
    visibility: 'PRIVATE_ORG',
    createdAt: '2026-12-12T00:00:00Z',
    updatedAt: '2026-12-12T00:00:00Z',
  };

  const samplePassport: DigitalRebirthPassport = {
    id: 'pass-1',
    resourceId: 'res-1',
    ownerUid: 'owner-1',
    organisationId: 'org-1',
    passportNumber: 'REB-NG-2026-ABCDEF12',
    resourceTitle: 'Dell Latitude 5420',
    categoryId: 'computers-laptops',
    manufacturer: 'Dell',
    model: '5420',
    condition: 'MINOR_FAULT',
    currentStatus: 'ASSESSED',
    currentCustodianId: 'org-1',
    recoveryPartnerId: null,
    verificationLevel: 'RECORDED',
    finalOutcome: null,
    publicVisibility: 'PUBLIC',
    latestEventHash: 'GENESIS_HASH_1',
    createdAt: '2026-12-12T00:00:00Z',
    updatedAt: '2026-12-12T00:00:00Z',
  };

  beforeEach(() => {
    idCounter = 0;
    mockBatchOps.set.mockReset();
    mockBatchOps.update.mockReset();
    mockBatchOps.delete.mockReset();
    mockBatchOps.commit.mockReset().mockResolvedValue(undefined);
    mockTxOps.get.mockClear();
    mockTxOps.set.mockReset();
    mockTxOps.update.mockReset();
    mockTxOps.delete.mockReset();
    mockLiveDocs = {
      'resources/res-1': { ...sampleResource },
      'passports/pass-1': { ...samplePassport },
      'publicPassports/REB-NG-2026-ABCDEF12': { passportId: 'pass-1', publicEventIds: [] },
    };
  });

  it('commits lock, passport, genesis event, public projection, public event, and audit log inside one runTransaction', async () => {
    const issued = await issuePassportForResource(sampleResource, 'owner-1');
    expect(issued.passportNumber).toMatch(/^REB-NG-\d{4}-[A-Z0-9]{6,12}$/);
    expect(mockTxOps.get).toHaveBeenCalledTimes(2);
    expect(mockTxOps.set).toHaveBeenCalledTimes(6);
  });

  it('propagates transaction failure cleanly without partial success', async () => {
    mockTxOps.set.mockImplementationOnce(() => {
      throw new Error('Simulated transaction write failure');
    });
    await expect(issuePassportForResource(sampleResource, 'owner-1')).rejects.toThrow(
      'Simulated transaction write failure',
    );
  });

  it('throws PassportConflictError when resourcePassportLocks already exists (duplicate issuance prevented)', async () => {
    mockLiveDocs['resourcePassportLocks/res-1'] = {
      resourceId: 'res-1',
      passportId: 'pass-existing',
    };
    await expect(issuePassportForResource(sampleResource, 'owner-1')).rejects.toBeInstanceOf(
      PassportConflictError,
    );
    expect(mockTxOps.set).not.toHaveBeenCalled();
  });

  it('throws when the backing resource document is missing', async () => {
    delete mockLiveDocs['resources/res-1'];
    await expect(issuePassportForResource(sampleResource, 'owner-1')).rejects.toThrow(
      /Resource record not found/,
    );
    expect(mockTxOps.set).not.toHaveBeenCalled();
  });

  it('appends custody event atomically inside runTransaction and syncs public projection', async () => {
    const event = await appendCustodyEvent({
      passport: samplePassport,
      actorUid: 'partner-user',
      verificationLevel: 'ATTESTED',
      input: {
        eventType: 'LISTED',
        newCustodianId: 'partner-org',
        location: 'Dutse, Jigawa, NG',
        evidenceReference: 'DOC-101',
        notes: 'Listed for repair partner matching.',
      },
    });

    expect(event.previousEventHash).toBe('GENESIS_HASH_1');
    expect(mockTxOps.set).toHaveBeenCalledTimes(4); // private event, public passport, public event, audit log
    expect(mockTxOps.update).toHaveBeenCalledTimes(1); // passport head update
  });

  it('throws PassportConflictError on concurrent hash modification before writing', async () => {
    mockLiveDocs['passports/pass-1'] = {
      ...samplePassport,
      latestEventHash: 'MODIFIED_BY_ANOTHER_ACTOR',
    };

    await expect(
      appendCustodyEvent({
        passport: samplePassport,
        actorUid: 'owner-1',
        verificationLevel: 'RECORDED',
        input: {
          eventType: 'LISTED',
          newCustodianId: 'org-1',
          location: 'Dutse, Jigawa, NG',
          evidenceReference: null,
          notes: 'Stale write attempt.',
        },
      }),
    ).rejects.toBeInstanceOf(PassportConflictError);

    expect(mockTxOps.set).not.toHaveBeenCalled();
    expect(mockTxOps.update).not.toHaveBeenCalled();
  });

  it('rejects invalid lifecycle transitions before mutating passport or event log', async () => {
    await expect(
      appendCustodyEvent({
        passport: samplePassport, // ASSESSED -> RECOVERED skips LISTED/MATCHED/COLLECTED/IN_PROCESSING
        actorUid: 'owner-1',
        verificationLevel: 'RECORDED',
        input: {
          eventType: 'RECOVERED',
          newCustodianId: 'org-1',
          location: 'Dutse, Jigawa, NG',
          evidenceReference: 'REC-1',
          notes: 'Illegal lifecycle jump.',
        },
      }),
    ).rejects.toThrow(/Invalid passport lifecycle transition/);

    expect(mockTxOps.set).not.toHaveBeenCalled();
    expect(mockTxOps.update).not.toHaveBeenCalled();
  });

  it('AUD-3B13-2 blocks legacy unindexed PUBLIC append without verified mirrors, and preserves backed public events without publishing private-only events', async () => {
    // 1. Legacy doc lacking publicEventIds while private event exists without public mirror -> BLOCKED before write
    mockLiveDocs['publicPassports/REB-NG-2026-ABCDEF12'] = { passportId: 'pass-1' };
    mockLiveDocs['passports/pass-1/events/priv-only-1'] = {
      passportId: 'pass-1',
      eventType: 'REGISTERED',
      timestamp: '2026-12-12T00:00:00Z',
      eventHash: 'h-priv-only',
    };
    await expect(
      appendCustodyEvent({
        passport: samplePassport,
        actorUid: 'owner-1',
        verificationLevel: 'RECORDED',
        input: {
          eventType: 'LISTED',
          newCustodianId: 'org-1',
          location: 'Dutse, Jigawa, NG',
          evidenceReference: null,
          notes: 'Should block rather than overwrite unknown legacy history.',
        },
      }),
    ).rejects.toBeInstanceOf(PassportConflictError);
    expect(mockTxOps.set).not.toHaveBeenCalled();

    // 2. Legacy doc WITH backed public event ev-pub-1 + private-only event priv-only-2 -> keeps ev-pub-1, excludes priv-only-2
    delete mockLiveDocs['passports/pass-1/events/priv-only-1'];
    mockLiveDocs['passports/pass-1/events/ev-pub-1'] = {
      passportId: 'pass-1',
      eventType: 'REGISTERED',
      timestamp: '2026-12-12T00:00:00Z',
      eventHash: 'h-pub-1',
    };
    mockLiveDocs['publicPassports/REB-NG-2026-ABCDEF12/events/ev-pub-1'] = {
      eventType: 'REGISTERED',
      timestamp: '2026-12-12T00:00:00Z',
      eventHash: 'h-pub-1',
    };
    mockLiveDocs['passports/pass-1/events/priv-only-2'] = {
      passportId: 'pass-1',
      eventType: 'ASSESSED',
      timestamp: '2026-12-12T00:01:00Z',
      eventHash: 'h-priv-2',
    };

    const appended = await appendCustodyEvent({
      passport: samplePassport,
      actorUid: 'owner-1',
      verificationLevel: 'RECORDED',
      input: {
        eventType: 'LISTED',
        newCustodianId: 'org-1',
        location: 'Dutse, Jigawa, NG',
        evidenceReference: null,
        notes: 'Preserves verified legacy public event.',
      },
    });
    const publicWrite = mockTxOps.set.mock.calls.find(
      (c) => c[0]?.path === 'publicPassports/REB-NG-2026-ABCDEF12',
    );
    expect(publicWrite?.[1]?.publicEventIds).toEqual(['ev-pub-1', appended.id]);
    expect(publicWrite?.[1]?.publicEventIds).not.toContain('priv-only-2');
  });

  it('AUD-3B13-2 rejects legacy PUBLIC->PRIVATE toggle without index and deletes indexed mirrors atomically', async () => {
    // Legacy unindexed PUBLIC doc -> blocked cleanly
    mockLiveDocs['publicPassports/REB-NG-2026-ABCDEF12'] = { passportId: 'pass-1' };
    await expect(togglePassportVisibility(samplePassport, 'owner-1')).rejects.toBeInstanceOf(
      PassportConflictError,
    );
    expect(mockTxOps.delete).not.toHaveBeenCalled();

    // Indexed PUBLIC doc with 2 mirror events -> deletes parent + both events atomically
    mockLiveDocs['publicPassports/REB-NG-2026-ABCDEF12'] = {
      passportId: 'pass-1',
      publicEventIds: ['ev-1', 'ev-2'],
    };
    mockLiveDocs['publicPassports/REB-NG-2026-ABCDEF12/events/ev-1'] = { eventHash: 'h1' };
    mockLiveDocs['publicPassports/REB-NG-2026-ABCDEF12/events/ev-2'] = { eventHash: 'h2' };

    const next = await togglePassportVisibility(samplePassport, 'owner-1');
    expect(next).toBe('PRIVATE');
    const deletedPaths = mockTxOps.delete.mock.calls.map((c) => c[0]?.path).sort();
    expect(deletedPaths).toEqual([
      'publicPassports/REB-NG-2026-ABCDEF12',
      'publicPassports/REB-NG-2026-ABCDEF12/events/ev-1',
      'publicPassports/REB-NG-2026-ABCDEF12/events/ev-2',
    ]);
  });

  it('AUD-3B13-2 distinguishes explicit empty [], partial missing event failure, and legacy unindexed reads', async () => {
    mockLiveDocs['publicPassports/REB-EMPTY'] = {
      passportId: 'p-empty',
      passportNumber: 'REB-EMPTY',
      resourceTitle: 'Laptop',
      categoryId: 'computers-laptops',
      manufacturer: null,
      model: null,
      condition: 'WORKING',
      currentStatus: 'REGISTERED',
      verificationLevel: 'RECORDED',
      finalOutcome: null,
      publicEventIds: [],
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    };
    const emptyRes = await getPublicPassportByNumber('REB-EMPTY');
    expect(emptyRes?.timelineStatus).toBe('COMPLETE');
    expect(emptyRes?.timelineNotice).toBeNull();
    expect(emptyRes?.timeline).toEqual([]);

    mockLiveDocs['publicPassports/REB-PARTIAL'] = {
      ...mockLiveDocs['publicPassports/REB-EMPTY'],
      passportNumber: 'REB-PARTIAL',
      publicEventIds: ['ev-present', 'ev-missing'],
    };
    mockLiveDocs['publicPassports/REB-PARTIAL/events/ev-present'] = {
      eventType: 'REGISTERED',
      timestamp: '2026-12-01T00:00:00Z',
      location: 'Dutse, Jigawa, NG',
      verificationLevel: 'RECORDED',
      eventHash: 'h-present',
    };
    const partialRes = await getPublicPassportByNumber('REB-PARTIAL');
    expect(partialRes?.timelineStatus).toBe('PARTIAL_FAILURE');
    expect(partialRes?.missingEventIds).toEqual(['ev-missing']);
    expect(partialRes?.timelineNotice).toMatch(/could not be verified or retrieved/);
  });

  it('toggles visibility atomically and guards against concurrent visibility flips', async () => {
    const next = await togglePassportVisibility(samplePassport, 'owner-1');
    expect(next).toBe('PRIVATE');
    expect(mockTxOps.update).toHaveBeenCalledTimes(1);
    expect(mockTxOps.delete).toHaveBeenCalledTimes(1);
    expect(mockTxOps.set).toHaveBeenCalledTimes(1); // audit log

    mockLiveDocs['passports/pass-1'] = {
      ...samplePassport,
      publicVisibility: 'PRIVATE',
    };
    await expect(togglePassportVisibility(samplePassport, 'owner-1')).rejects.toBeInstanceOf(
      PassportConflictError,
    );
  });

  it('sanitizes legacy publicPassports resourceTitle and event locations on read (D-1) and reads resource locks cleanly', async () => {
    mockLiveDocs['publicPassports/REB-NG-2026-LEGACY01'] = {
      passportId: 'pass-legacy',
      passportNumber: 'REB-NG-2026-LEGACY01',
      resourceTitle: 'Laptop Call +2348031234567 a@legacy.ng',
      categoryId: 'computers-laptops',
      manufacturer: 'HP',
      model: 'EliteBook',
      condition: 'MINOR_FAULT',
      currentStatus: 'REGISTERED',
      verificationLevel: 'RECORDED',
      finalOutcome: null,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    };
    mockLiveDocs['publicPassports/REB-NG-2026-LEGACY01/events/ev-leg'] = {
      eventType: 'COLLECTED',
      timestamp: '2026-12-01T00:00:00Z',
      location: 'Shop 12 GRA Phase 2 Estate, Dutse, Jigawa, NG',
      verificationLevel: 'RECORDED',
      eventHash: 'h-leg',
    };
    mockLiveDocs['resourcePassportLocks/res-1'] = {
      resourceId: 'res-1',
      passportId: 'pass-1',
      passportNumber: 'REB-NG-2026-ABCDEF12',
    };

    const view = await getPublicPassportByNumber('reb-ng-2026-legacy01');
    expect(view?.resourceTitle).not.toContain('2348031234567');
    expect(view?.resourceTitle).not.toContain('a@legacy.ng');
    expect(view?.timeline[0]?.location).toBe('Dutse, Jigawa, NG');

    const lock = await getPassportLockForResource('res-1');
    expect(lock?.passportId).toBe('pass-1');
    expect(await getPassportLockForResource('res-missing')).toBeNull();
  });

  describe('DOM-P6 / P7 / P7b Passport lock backfill planner', () => {
    const makePassport = (
      overrides: Partial<DigitalRebirthPassport>,
    ): DigitalRebirthPassport => ({
      ...samplePassport,
      ...overrides,
    });

    const makeResource = (
      overrides: Partial<BackingResourceReference>,
    ): BackingResourceReference => ({
      id: 'res-1',
      ownerUid: 'owner-1',
      organisationId: 'org-1',
      ...overrides,
    });

    const makeLock = (
      overrides: Partial<ExistingPassportLockRecord>,
    ): ExistingPassportLockRecord => ({
      id: 'res-1',
      resourceId: 'res-1',
      passportId: 'pass-1',
      passportNumber: 'REB-NG-2026-ABCDEF12',
      ownerUid: 'owner-1',
      organisationId: 'org-1',
      ...overrides,
    });

    it('detects duplicate passports with NO lock and duplicate passports WITH an existing lock without picking a winner', () => {
      const plan = planPassportLockBackfill({
        passports: [
          makePassport({ id: 'p-no-1', resourceId: 'res-dup-nolock', passportNumber: 'REB-1', createdAt: '2026-12-01T00:00:00Z' }),
          makePassport({ id: 'p-no-2', resourceId: 'res-dup-nolock', passportNumber: 'REB-2', createdAt: '2026-12-02T00:00:00Z' }),
          makePassport({ id: 'p-locked-1', resourceId: 'res-dup-locked', passportNumber: 'REB-3', createdAt: '2026-12-01T00:00:00Z' }),
          makePassport({ id: 'p-locked-2', resourceId: 'res-dup-locked', passportNumber: 'REB-4', createdAt: '2026-12-02T00:00:00Z' }),
        ],
        existingLocks: [
          makeLock({ id: 'res-dup-locked', resourceId: 'res-dup-locked', passportId: 'p-locked-1' }),
        ],
        resources: [
          makeResource({ id: 'res-dup-nolock' }),
          makeResource({ id: 'res-dup-locked' }),
        ],
      });

      expect(plan.alreadyLocked).toEqual([]);
      expect(plan.readyToBackfill).toEqual([]);
      expect(plan.duplicateConflicts).toHaveLength(2);
      expect(plan.quarantine.map((q) => q.category)).toEqual([
        'DUPLICATE_PASSPORTS_NO_LOCK',
        'DUPLICATE_PASSPORTS_WITH_EXISTING_LOCK',
      ]);
    });

    it('quarantines locks pointing to wrong/missing passports, missing resources, and owner/org mismatches', () => {
      const plan = planPassportLockBackfill({
        passports: [
          makePassport({ id: 'p-wrong', resourceId: 'res-wrong-lock' }),
          makePassport({ id: 'p-no-res', resourceId: 'res-missing-backing' }),
          makePassport({ id: 'p-org-bad', resourceId: 'res-org-mismatch', ownerUid: 'owner-1', organisationId: 'org-A' }),
        ],
        existingLocks: [
          makeLock({ id: 'res-wrong-lock', resourceId: 'res-wrong-lock', passportId: 'p-other' }),
          makeLock({ id: 'res-missing-pass', resourceId: 'res-missing-pass', passportId: 'p-nonexistent' }),
        ],
        resources: [
          makeResource({ id: 'res-wrong-lock' }),
          makeResource({ id: 'res-org-mismatch', ownerUid: 'owner-1', organisationId: 'org-B' }),
        ],
      });

      expect(plan.readyToBackfill).toEqual([]);
      expect(plan.alreadyLocked).toEqual([]);
      expect(plan.quarantine.map((q) => q.category).sort()).toEqual([
        'LOCK_POINTS_TO_MISSING_PASSPORT',
        'LOCK_POINTS_TO_WRONG_PASSPORT',
        'MISSING_BACKING_RESOURCE',
        'OWNERSHIP_OR_ORG_MISMATCH',
      ]);
    });

    it('rejects empty, whitespace-only, and malformed passport/lock identifiers without placing them in readyToBackfill', () => {
      const plan = planPassportLockBackfill({
        passports: [
          makePassport({ id: 'p-ws-res', resourceId: '   ' }),
          makePassport({ id: 'p-empty-num', resourceId: 'res-ok', passportNumber: ' ' }),
          makePassport({ id: '  ', resourceId: 'res-ws-id' }),
          makePassport({ id: 'p-empty-owner', resourceId: 'res-ok-2', ownerUid: '' }),
        ],
        existingLocks: [
          makeLock({ id: 'mismatch-doc-id', resourceId: 'res-ok', passportId: 'p-other' }),
          makeLock({ id: 'res-empty-pid', resourceId: 'res-empty-pid', passportId: '  ' }),
        ],
      });

      expect(plan.readyToBackfill).toEqual([]);
      expect(plan.malformedRecords).toHaveLength(6);
      expect(plan.quarantine.every((q) => q.category.startsWith('MALFORMED_'))).toBe(true);
    });

    it('is deterministic and idempotent across randomized input orders and repeated runs', () => {
      const p1 = makePassport({ id: 'p-1', resourceId: 'res-z', passportNumber: 'REB-Z', createdAt: '2026-12-01T00:00:00Z' });
      const p2 = makePassport({ id: 'p-2', resourceId: 'res-a', passportNumber: 'REB-A', createdAt: '2026-12-01T00:00:00Z' });
      const p3 = makePassport({ id: 'p-3', resourceId: 'res-locked', passportNumber: 'REB-L', createdAt: '2026-12-01T00:00:00Z' });
      const lock3 = makeLock({ id: 'res-locked', resourceId: 'res-locked', passportId: 'p-3' });
      const resources = [
        makeResource({ id: 'res-z' }),
        makeResource({ id: 'res-a' }),
        makeResource({ id: 'res-locked' }),
      ];

      const run1 = planPassportLockBackfill({
        passports: [p1, p3, p2],
        existingLocks: [lock3],
        resources,
      });
      const run2 = planPassportLockBackfill({
        passports: [p2, p1, p3],
        existingLocks: [lock3],
        resources: [...resources].reverse(),
      });

      expect(run1).toEqual(run2);
      expect(run1.alreadyLocked).toEqual(['res-locked']);
      expect(run1.readyToBackfill.map((c) => c.resourceId)).toEqual(['res-a', 'res-z']);
    });
  });
});
