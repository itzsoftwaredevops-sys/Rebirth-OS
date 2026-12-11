import { describe, expect, it } from 'vitest';
import { evaluateResourceAssessment, type AssessmentInput } from '@/domain/assessment';

const baseInput: AssessmentInput = {
  categoryId: 'computers-laptops',
  condition: 'WORKING',
  approximateAgeYears: 3,
  damageDescription: 'Clean corporate laptop with intact screen, keyboard, and charger.',
  powersOn: true,
  isComplete: true,
  availableParts: 'Original 65W charger',
  repairHistory: '',
  evidenceCount: 1,
  hazardousIndicators: {
    swollenOrLeakingBattery: false,
    crackedCrtDisplay: false,
    burntPcbOrChemicalOdor: false,
    mercuryContainingLamp: false,
  },
};

describe('Deterministic resource assessment engine', () => {
  it('recommends REUSE_CANDIDATE for working recent complete equipment', () => {
    const result = evaluateResourceAssessment(baseInput);
    expect(result.recommendation).toBe('REUSE_CANDIDATE');
    expect(result.humanReviewRequired).toBe(false);
    expect(result.evidenceCompleteness).toBe(100);
    expect(result.safetyWarnings.some((w) => w.includes('Data Sanitization'))).toBe(true);
  });

  it('recommends REPAIR_CANDIDATE for MINOR_FAULT equipment', () => {
    const result = evaluateResourceAssessment({
      ...baseInput,
      condition: 'MINOR_FAULT',
    });
    expect(result.recommendation).toBe('REPAIR_CANDIDATE');
  });

  it('recommends RECYCLING_CANDIDATE for old non-functional equipment failing power-on', () => {
    const result = evaluateResourceAssessment({
      ...baseInput,
      condition: 'NON_FUNCTIONAL',
      powersOn: false,
      approximateAgeYears: 9,
    });
    expect(result.recommendation).toBe('RECYCLING_CANDIDATE');
  });

  it('ALWAYS returns SPECIALIST_REVIEW_REQUIRED and humanReviewRequired=true for hazardous indicators', () => {
    const result = evaluateResourceAssessment({
      ...baseInput,
      condition: 'WORKING',
      hazardousIndicators: {
        ...baseInput.hazardousIndicators,
        swollenOrLeakingBattery: true,
      },
    });
    expect(result.recommendation).toBe('SPECIALIST_REVIEW_REQUIRED');
    expect(result.humanReviewRequired).toBe(true);
    expect(result.safetyWarnings.some((w) => w.includes('Thermal Runaway'))).toBe(true);
  });

  it('flags humanReviewRequired when evidence completeness is below 50%', () => {
    const result = evaluateResourceAssessment({
      ...baseInput,
      approximateAgeYears: null,
      powersOn: null,
      isComplete: null,
      damageDescription: 'Broken',
      evidenceCount: 0,
    });
    expect(result.evidenceCompleteness).toBeLessThan(50);
    expect(result.humanReviewRequired).toBe(true);
    expect(result.missingInformation.length).toBeGreaterThanOrEqual(4);
  });
});
