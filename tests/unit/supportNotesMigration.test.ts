import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockBatchOps = {
  set: vi.fn(),
  update: vi.fn(),
  commit: vi.fn(async () => undefined),
};

const DELETE_FIELD_SENTINEL = { __mockDeleteField: true };

interface MockDocRecord {
  id: string;
  data: Record<string, unknown>;
}

let mockTicketDocs: MockDocRecord[] = [];
let mockExistingPrivateNotes: Record<string, { notes: string } | undefined> = {};

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  deleteField: vi.fn(() => DELETE_FIELD_SENTINEL),
  doc: vi.fn((arg1, ...segments: string[]) => {
    if (segments.length === 0 && arg1?.path) {
      return { path: `${arg1.path}/auto-audit-1`, id: 'auto-audit-1' };
    }
    const full = segments.join('/');
    return { path: full, id: full.split('/').pop() ?? 'doc-id' };
  }),
  getDoc: vi.fn(async (ref: { path: string }) => {
    const existing = mockExistingPrivateNotes[ref.path];
    return {
      exists: () => Boolean(existing),
      data: () => existing,
    };
  }),
  getDocs: vi.fn(async () => ({
    docs: mockTicketDocs.map((item) => ({
      id: item.id,
      ref: { path: `supportTickets/${item.id}`, id: item.id },
      data: () => item.data,
    })),
  })),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn((ref) => ref),
  runTransaction: vi.fn(),
  updateDoc: vi.fn(),
  writeBatch: vi.fn(() => mockBatchOps),
}));

vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => ({ db: {} })),
}));

import {
  adminAuditLegacySupportNotes,
  adminMigrateLegacySupportNotes,
} from '@/services/adminService';

describe('F-01 Legacy support ticket internalNotes audit & migration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTicketDocs = [];
    mockExistingPrivateNotes = {};
  });

  it('audits supportTickets and flags only documents containing legacy parent internalNotes', async () => {
    mockTicketDocs = [
      { id: 't-clean', data: { status: 'OPEN', message: 'Hello' } },
      { id: 't-legacy-str', data: { status: 'IN_REVIEW', internalNotes: 'Sensitive note' } },
      { id: 't-legacy-null', data: { status: 'OPEN', internalNotes: null } },
    ];

    const audit = await adminAuditLegacySupportNotes();
    expect(audit.scannedCount).toBe(3);
    expect(audit.legacyTicketIds).toEqual(['t-legacy-str', 't-legacy-null']);
    expect(audit.truncated).toBe(false);
  });

  it('no-ops without writing when no legacy parent internalNotes exist', async () => {
    mockTicketDocs = [{ id: 't-clean', data: { status: 'OPEN' } }];

    const result = await adminMigrateLegacySupportNotes('admin-1');
    expect(result.migratedCount).toBe(0);
    expect(result.migratedTicketIds).toEqual([]);
    expect(mockBatchOps.commit).not.toHaveBeenCalled();
  });

  it('copies unmigrated notes to privateNotes/admin, strips parent internalNotes with deleteField(), and preserves existing privateNotes', async () => {
    mockTicketDocs = [
      { id: 't-1', data: { status: 'IN_REVIEW', internalNotes: '  Confidential fraud note  ' } },
      { id: 't-2', data: { status: 'RESOLVED', internalNotes: 'Old duplicate parent note' } },
      { id: 't-clean', data: { status: 'OPEN' } },
    ];
    mockExistingPrivateNotes = {
      'supportTickets/t-2/privateNotes/admin': { notes: 'Newer isolated note' },
    };

    const result = await adminMigrateLegacySupportNotes('admin-1');
    expect(result.migratedCount).toBe(2);
    expect(result.migratedTicketIds).toEqual(['t-1', 't-2']);

    // Copies only t-1 to privateNotes/admin (t-2 already had privateNotes/admin), plus 1 auditLogs entry
    expect(mockBatchOps.set).toHaveBeenCalledTimes(2);
    expect(mockBatchOps.set).toHaveBeenNthCalledWith(
      1,
      { path: 'supportTickets/t-1/privateNotes/admin', id: 'admin' },
      expect.objectContaining({
        notes: 'Confidential fraud note',
        updatedByUid: 'admin-1',
        migratedFromParent: true,
      }),
    );
    expect(mockBatchOps.set).toHaveBeenNthCalledWith(
      2,
      { path: 'auditLogs/auto-audit-1', id: 'auto-audit-1' },
      expect.objectContaining({
        actorUid: 'admin-1',
        action: 'SUPPORT_TICKETS_LEGACY_NOTES_MIGRATED',
      }),
    );

    // Strips parent internalNotes from both legacy tickets
    expect(mockBatchOps.update).toHaveBeenCalledTimes(2);
    expect(mockBatchOps.update).toHaveBeenNthCalledWith(
      1,
      { path: 'supportTickets/t-1', id: 't-1' },
      expect.objectContaining({ internalNotes: DELETE_FIELD_SENTINEL }),
    );
    expect(mockBatchOps.update).toHaveBeenNthCalledWith(
      2,
      { path: 'supportTickets/t-2', id: 't-2' },
      expect.objectContaining({ internalNotes: DELETE_FIELD_SENTINEL }),
    );
    expect(mockBatchOps.commit).toHaveBeenCalledTimes(1);
  });
});
