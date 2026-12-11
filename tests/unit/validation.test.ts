import { describe, expect, it } from 'vitest';
import { resourceRegistrationSchema } from '@/validation/schemas';

describe('Resource registration Zod schema', () => {
  const validPayload = {
    title: 'Dell Latitude 5420 Laptop',
    description: 'Corporate laptop with degraded battery and cracked hinge; powers on normally.',
    categoryId: 'computers-laptops',
    manufacturer: 'Dell',
    model: 'Latitude 5420',
    condition: 'MINOR_FAULT' as const,
    approximateAgeYears: 4,
    quantity: 1,
    estimatedWeightGrams: 1400,
    countryCode: 'ng',
    region: 'Lagos',
    city: 'Ikeja',
    recoveryPreference: 'REPAIR' as const,
    ownershipDeclared: true as const,
    evidenceReferences: [],
    contactPreferences: {
      allowInAppMessages: true,
      preferredWindow: 'Weekdays 9am-4pm WAT',
    },
    consentAccepted: true as const,
  };

  it('accepts a valid resource registration payload and normalizes countryCode', () => {
    const parsed = resourceRegistrationSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.countryCode).toBe('NG');
    }
  });

  it('rejects submissions without ownership declaration or consent', () => {
    const withoutOwnership = resourceRegistrationSchema.safeParse({
      ...validPayload,
      ownershipDeclared: false,
    });
    expect(withoutOwnership.success).toBe(false);

    const withoutConsent = resourceRegistrationSchema.safeParse({
      ...validPayload,
      consentAccepted: false,
    });
    expect(withoutConsent.success).toBe(false);
  });
});
