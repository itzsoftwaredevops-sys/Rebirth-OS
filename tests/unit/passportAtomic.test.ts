import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  getDoc: vi.fn(),
  getDocs: vi.fn(async () => ({ docs: [] })),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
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
      'passports/pass-1': { ...samplePassport },
      'publicPassports/REB-NG-2026-ABCDEF12': { passportId: 'pass-1' },
    };
  });

  it('commits passport, genesis event, public projection, public event, and audit log in one atomic writeBatch', async () => {
    const issued = await issuePassportForResource(sampleResource, 'owner-1');
    expect(issued.passportNumber).toMatch(/^REB-NG-\d{4}-[A-Z0-9]{6,12}$/);
    expect(mockBatchOps.set).toHaveBeenCalledTimes(5);
    expect(mockBatchOps.commit).toHaveBeenCalledTimes(1);
  });

  it('propagates batch failure cleanly without partial success', async () => {
    mockBatchOps.commit.mockRejectedValueOnce(new Error('Simulated network write failure'));
    await expect(issuePassportForResource(sampleResource, 'owner-1')).rejects.toThrow(
      'Simulated network write failure',
    );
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
});
