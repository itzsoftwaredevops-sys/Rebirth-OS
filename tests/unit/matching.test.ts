import { describe, expect, it } from 'vitest';
import {
  isPartnerVerificationValid,
  rankRecoveryPartners,
  scoreRecoveryPartner,
} from '@/domain/matching';
import type { RecoveryPartnerProfile } from '@/domain/types';

const licensedRecycler: RecoveryPartnerProfile = {
  id: 'p-recycler',
  organisationId: 'org-rec',
  organisationName: 'Lagos Licensed WEEE Recovery Ltd',
  partnerType: 'RECOVERY_PARTNER',
  capabilities: ['computers-laptops', 'monitors'],
  handlesHazardous: true,
  serviceRegions: ['Lagos', 'Ogun'],
  countryCode: 'NG',
  verificationStatus: 'VERIFIED',
  verificationExpiresAt: '2028-01-01T00:00:00Z',
  permitReference: 'NESREA-2026-001',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const repairShop: RecoveryPartnerProfile = {
  id: 'p-repair',
  organisationId: 'org-rep',
  organisationName: 'Ikeja Laptop Repair Hub',
  partnerType: 'REPAIR_TECHNICIAN',
  capabilities: ['computers-laptops'],
  handlesHazardous: false,
  serviceRegions: ['Lagos'],
  countryCode: 'NG',
  verificationStatus: 'VERIFIED',
  verificationExpiresAt: '2028-01-01T00:00:00Z',
  permitReference: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const unverifiedShop: RecoveryPartnerProfile = {
  ...repairShop,
  id: 'p-pending',
  verificationStatus: 'PENDING',
};

describe('Transparent partner matching engine', () => {
  const fixedNow = new Date('2026-12-11T00:00:00Z');

  it('excludes non-hazardous partners from HAZARDOUS_DAMAGED resources', () => {
    const res = scoreRecoveryPartner(
      {
        categoryId: 'monitors',
        condition: 'HAZARDOUS_DAMAGED',
        countryCode: 'NG',
        region: 'Lagos',
        recoveryPreference: 'RECYCLE',
        recommendation: 'SPECIALIST_REVIEW_REQUIRED',
      },
      repairShop,
      fixedNow,
    );
    expect(res.eligible).toBe(false);
    expect(res.score).toBe(0);
    expect(res.disqualificationReason).toContain('hazardous');
  });

  it('excludes draft, under-review, suspended, or expired partners', () => {
    const expiredShop: RecoveryPartnerProfile = {
      ...repairShop,
      id: 'p-expired',
      verificationExpiresAt: '2026-01-01T00:00:00Z',
    };
    const draftShop: RecoveryPartnerProfile = {
      ...repairShop,
      id: 'p-draft',
      verificationStatus: 'DRAFT',
    };
    const underReviewShop: RecoveryPartnerProfile = {
      ...repairShop,
      id: 'p-review',
      verificationStatus: 'UNDER_REVIEW',
    };
    const suspendedShop: RecoveryPartnerProfile = {
      ...repairShop,
      id: 'p-suspended',
      verificationStatus: 'SUSPENDED',
    };

    expect(isPartnerVerificationValid(repairShop, fixedNow)).toBe(true);
    expect(isPartnerVerificationValid(unverifiedShop, fixedNow)).toBe(false);
    expect(isPartnerVerificationValid(expiredShop, fixedNow)).toBe(false);
    expect(isPartnerVerificationValid(draftShop, fixedNow)).toBe(false);
    expect(isPartnerVerificationValid(underReviewShop, fixedNow)).toBe(false);
    expect(isPartnerVerificationValid(suspendedShop, fixedNow)).toBe(false);

    const res = scoreRecoveryPartner(
      {
        categoryId: 'computers-laptops',
        condition: 'MINOR_FAULT',
        countryCode: 'NG',
        region: 'Lagos',
        recoveryPreference: 'REPAIR',
      },
      unverifiedShop,
      fixedNow,
    );
    expect(res.eligible).toBe(false);
  });

  it('ranks verified, specialised, local partners highest with clear reasons', () => {
    const ranked = rankRecoveryPartners(
      {
        categoryId: 'computers-laptops',
        condition: 'MINOR_FAULT',
        countryCode: 'NG',
        region: 'Lagos',
        recoveryPreference: 'REPAIR',
        recommendation: 'REPAIR_CANDIDATE',
      },
      [licensedRecycler, repairShop, unverifiedShop],
      fixedNow,
    );

    expect(ranked[0].partner.id).toBe('p-repair');
    expect(ranked[0].eligible).toBe(true);
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    expect(ranked[0].reasons.length).toBeGreaterThanOrEqual(3);
    expect(ranked[2].eligible).toBe(false);
  });
});
