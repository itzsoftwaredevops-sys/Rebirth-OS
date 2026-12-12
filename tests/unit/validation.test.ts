import { describe, expect, it } from 'vitest';
import {
  createOrganisationSchema,
  custodyEventInputSchema,
  evidenceReferenceSchema,
  inviteMemberSchema,
  loginSchema,
  marketplaceListingSchema,
  registerAccountSchema,
  resourceRegistrationSchema,
} from '@/validation/schemas';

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
    region: 'Jigawa',
    city: 'Dutse',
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

  it('rejects submissions without ownership declaration or consent with expected messages', () => {
    const withoutOwnership = resourceRegistrationSchema.safeParse({
      ...validPayload,
      ownershipDeclared: false,
    });
    expect(withoutOwnership.success).toBe(false);
    if (!withoutOwnership.success) {
      expect(withoutOwnership.error.issues[0]?.message).toBe(
        'Ownership or authorised control declaration is required',
      );
    }

    const withoutConsent = resourceRegistrationSchema.safeParse({
      ...validPayload,
      consentAccepted: false,
    });
    expect(withoutConsent.success).toBe(false);
    if (!withoutConsent.success) {
      expect(withoutConsent.error.issues[0]?.message).toBe('Submission consent is required');
    }
  });

  it('rejects oversized evidenceReferences arrays exceeding .max(10) bound', () => {
    const oversizedEvidence = Array.from({ length: 11 }, (_, idx) => ({
      label: `Photo ${idx + 1}`,
      referenceType: 'PHOTO_METADATA' as const,
      uriOrRef: `local-ref://item-${idx + 1}.jpg`,
      capturedAt: new Date().toISOString(),
    }));
    const parsed = resourceRegistrationSchema.safeParse({
      ...validPayload,
      evidenceReferences: oversizedEvidence,
    });
    expect(parsed.success).toBe(false);
  });

  it('allows registering HAZARDOUS_DAMAGED resources for specialist triage', () => {
    const parsed = resourceRegistrationSchema.safeParse({
      ...validPayload,
      condition: 'HAZARDOUS_DAMAGED',
    });
    expect(parsed.success).toBe(true);
  });
});

describe('Auth, organisation, custody, and marketplace Zod schemas', () => {
  it('validates ISO datetimes on evidenceReferenceSchema', () => {
    expect(
      evidenceReferenceSchema.safeParse({
        label: 'Serial Tag',
        referenceType: 'DOCUMENT_REF',
        uriOrRef: 'doc://serial-tag',
        capturedAt: new Date().toISOString(),
      }).success,
    ).toBe(true);

    expect(
      evidenceReferenceSchema.safeParse({
        label: 'Serial Tag',
        referenceType: 'DOCUMENT_REF',
        uriOrRef: 'doc://serial-tag',
        capturedAt: 'not-an-iso-timestamp',
      }).success,
    ).toBe(false);
  });

  it('validates registration & login payloads including acceptedTerms error message', () => {
    const badTerms = registerAccountSchema.safeParse({
      displayName: 'Amina Yusuf',
      email: 'amina@example.com',
      password: 'Password123!',
      countryCode: 'ng',
      locale: 'en-NG',
      acceptedTerms: false,
    });
    expect(badTerms.success).toBe(false);
    if (!badTerms.success) {
      expect(badTerms.error.issues[0]?.message).toBe(
        'You must accept the Terms of Service and Privacy Policy',
      );
    }

    const validReg = registerAccountSchema.safeParse({
      displayName: 'Amina Yusuf',
      email: 'amina@example.com',
      password: 'Password123!',
      countryCode: 'ng',
      locale: 'en-NG',
      acceptedTerms: true,
    });
    expect(validReg.success).toBe(true);
    if (validReg.success) {
      expect(validReg.data.countryCode).toBe('NG');
    }

    expect(
      loginSchema.safeParse({ email: 'amina@example.com', password: 'Password123!' }).success,
    ).toBe(true);
    expect(loginSchema.safeParse({ email: 'bad-email', password: '' }).success).toBe(false);
  });

  it('validates organisation, member invitation, custody event, and marketplace listing schemas', () => {
    const org = createOrganisationSchema.safeParse({
      name: 'Dutse Repair Collective',
      legalName: 'Dutse Repair Collective Ltd',
      organisationType: 'REPAIR_WORKSHOP',
      countryCode: 'ng',
      currencyCode: 'ngn',
      address: '12 Kiyawa Road, Dutse',
    });
    expect(org.success).toBe(true);
    if (org.success) {
      expect(org.data.countryCode).toBe('NG');
      expect(org.data.currencyCode).toBe('NGN');
    }

    expect(
      inviteMemberSchema.safeParse({ email: 'tech@example.com', role: 'REPAIR_TECHNICIAN' }).success,
    ).toBe(true);
    expect(
      inviteMemberSchema.safeParse({ email: 'tech@example.com', role: 'SUPER_ADMIN' }).success,
    ).toBe(false);

    expect(
      custodyEventInputSchema.safeParse({
        eventType: 'COLLECTED',
        newCustodianId: 'partner-01',
        location: 'Dutse, Jigawa',
        evidenceReference: null,
        notes: 'Collected by verified pickup technician',
      }).success,
    ).toBe(true);

    const listing = marketplaceListingSchema.safeParse({
      listingType: 'RESOURCE',
      categoryId: 'computers-laptops',
      title: 'Refurbishable ThinkPad Batch',
      description: 'Ten corporate laptops verified free of swelling batteries.',
      condition: 'MINOR_FAULT',
      askingPriceMinor: 500000,
      currencyCode: 'ngn',
      countryCode: 'ng',
      region: 'Jigawa',
    });
    expect(listing.success).toBe(true);
    expect(
      marketplaceListingSchema.safeParse({
        listingType: 'RESOURCE',
        categoryId: 'computers-laptops',
        title: 'Refurbishable ThinkPad Batch',
        description: 'Ten corporate laptops verified free of swelling batteries.',
        condition: 'MINOR_FAULT',
        askingPriceMinor: -10,
        currencyCode: 'NGN',
        countryCode: 'NG',
        region: 'Jigawa',
      }).success,
    ).toBe(false);
    expect(
      marketplaceListingSchema.safeParse({
        listingType: 'RESOURCE',
        categoryId: 'computers-laptops',
        title: 'Hazardous Battery Pack',
        description: 'Swollen lithium-ion packs must never be listed publicly.',
        condition: 'HAZARDOUS_DAMAGED',
        askingPriceMinor: 0,
        currencyCode: 'NGN',
        countryCode: 'NG',
        region: 'Jigawa',
      }).success,
    ).toBe(false);
  });
});
