import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockBatchOps = {
  set: vi.fn(),
  commit: vi.fn(),
};

let autoCounter = 0;

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  doc: vi.fn((arg1, ...segments: string[]) => {
    if (segments.length === 0 && arg1?.path) {
      autoCounter += 1;
      return { path: `${arg1.path}/int-${autoCounter}`, id: `int-${autoCounter}` };
    }
    const full = segments.join('/');
    return { path: full, id: full.split('/').pop() ?? 'doc-id' };
  }),
  getDocs: vi.fn(async () => ({ docs: [] })),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  writeBatch: vi.fn(() => mockBatchOps),
}));

vi.mock('@/infrastructure/firebase/client', () => ({
  getFirebaseServices: vi.fn(() => ({ db: {} })),
}));

import {
  assertAnonymisedInterviewText,
  createStakeholderInterview,
} from '@/services/interviewService';

describe('MET-03 Stakeholder Interview Register anonymisation & audit', () => {
  beforeEach(() => {
    autoCounter = 0;
    mockBatchOps.set.mockReset();
    mockBatchOps.commit.mockReset().mockResolvedValue(undefined);
  });

  it('rejects notes unless anonymisation checkbox is explicitly confirmed', () => {
    expect(() =>
      assertAnonymisedInterviewText('Valid findings summary.', '', false),
    ).toThrow(/identifying names, emails, and phone numbers/);
  });

  it('rejects personal emails, phone numbers, and street markers in interview fields', async () => {
    await expect(
      createStakeholderInterview(
        {
          referenceId: 'INT-DUTSE-001',
          stakeholderCategory: 'REPAIR_TECHNICIAN',
          organisationType: 'REPAIR_WORKSHOP',
          interviewDate: '2026-12-12',
          status: 'COMPLETED',
          consentObtained: true,
          anonymisedConfirmed: true,
          researchThemes: ['parts'],
          keyFindingsSummary: 'Technician reached at tech@workshop.ng reported CRT shortages.',
          followUpActions: '',
        },
        'admin-1',
      ),
    ).rejects.toThrow(/EMAIL_ADDRESS/);

    await expect(
      createStakeholderInterview(
        {
          referenceId: 'Plot 4 Kano Road',
          stakeholderCategory: 'SME_CORPORATE',
          organisationType: 'SME',
          interviewDate: '2026-12-12',
          status: 'COMPLETED',
          consentObtained: true,
          anonymisedConfirmed: true,
          researchThemes: ['pricing'],
          keyFindingsSummary: 'Quoted modest fee tolerance for certified erasure.',
          followUpActions: '',
        },
        'admin-1',
      ),
    ).rejects.toThrow(/must not contain personal emails, phones, or street details/);

    expect(mockBatchOps.commit).not.toHaveBeenCalled();
  });

  it('writes anonymised interview record and audit log atomically via writeBatch', async () => {
    const created = await createStakeholderInterview(
      {
        referenceId: 'INT-DUTSE-001',
        stakeholderCategory: 'UNIVERSITY_INSTITUTION',
        organisationType: 'UNIVERSITY',
        interviewDate: '2026-12-12',
        status: 'COMPLETED',
        consentObtained: true,
        anonymisedConfirmed: true,
        researchThemes: ['inventory custody', 'bulk pickup'],
        keyFindingsSummary: 'ICT director requested documented chain-of-custody logs before releasing retired monitors.',
        followUpActions: 'Send institutional information sheet after legal counsel approval.',
      },
      'admin-1',
    );

    expect(created.referenceId).toBe('INT-DUTSE-001');
    expect(created.anonymisedConfirmed).toBe(true);
    expect(created.recordedByUid).toBe('admin-1');
    expect(mockBatchOps.set).toHaveBeenCalledTimes(2);
    expect(mockBatchOps.commit).toHaveBeenCalledTimes(1);
  });
});
