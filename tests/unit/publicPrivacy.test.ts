import { describe, expect, it } from 'vitest';
import {
  UserFacingValidationError,
  detectPublicPiiIndicators,
  formatPublicLocation,
  sanitizeFirestoreError,
  sanitizePublicHardwareField,
  sanitizePublicLocation,
  sanitizePublicResourceTitle,
} from '@/domain/privacy';
import { custodyEventInputSchema, resourceRegistrationSchema } from '@/validation/schemas';

describe('F04-1 / F04-3 Public privacy sanitization & Zod PII guards', () => {
  it('detects emails, phone numbers, GPS coordinates, street addresses, and contact prompts', () => {
    expect(detectPublicPiiIndicators('Call +234 803 123 4567 at Plot 14 Sani Abacha Way')).toEqual(
      expect.arrayContaining(['PHONE_NUMBER', 'STREET_ADDRESS', 'CONTACT_PROMPT']),
    );
    expect(detectPublicPiiIndicators('Reach user@company.ng')).toContain('EMAIL_ADDRESS');
    expect(detectPublicPiiIndicators('11.7471, 9.3389, Dutse')).toContain('GPS_COORDINATES');
    expect(detectPublicPiiIndicators('11.75 9.34')).toContain('GPS_COORDINATES');
    expect(detectPublicPiiIndicators('Shop 5 GRA Phase 2 Estate, Dutse')).toContain('STREET_ADDRESS');
    expect(detectPublicPiiIndicators('0803.123.4567')).toContain('PHONE_NUMBER');
    expect(detectPublicPiiIndicators('https://wa.me/2348031234567')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('u\u200bser@company.ng')).toContain('EMAIL_ADDRESS');
    expect(detectPublicPiiIndicators('Dell Latitude 5420 i5 Laptop')).toEqual([]);
  });

  it('sanitizes incidental emails and phones out of public passport resource titles', () => {
    const cleaned = sanitizePublicResourceTitle('HP ProBook - Call +2348031234567 or a@b.com');
    expect(cleaned).not.toContain('a@b.com');
    expect(cleaned).not.toContain('2348031234567');
    const urlCleaned = sanitizePublicResourceTitle('Monitor https://evil.test/ref @johndoe');
    expect(urlCleaned).not.toContain('evil.test');
    expect(urlCleaned).not.toContain('@johndoe');
    expect(sanitizePublicResourceTitle('   ')).toBe('Registered EEE Asset');
  });

  it('formats and sanitizes public locations to coarse City, State/Region, Country granularity', () => {
    expect(formatPublicLocation(' Dutse ', ' Jigawa ', 'ng')).toBe('Dutse, Jigawa, NG');
    expect(sanitizePublicLocation('Plot 12 Bello Road, Dutse, Jigawa, NG')).toBe('Dutse, Jigawa, NG');
    expect(sanitizePublicLocation('Shop 4 Federal Lowcost Estate, Dutse, Jigawa, NG')).toBe('Dutse, Jigawa, NG');
    expect(sanitizePublicLocation('11.7471, 9.3389')).toBe('Coarse Region Only (Redacted)');
    expect(sanitizePublicLocation('Dutse, Jigawa, NG')).toBe('Dutse, Jigawa, NG');
  });

  it('rejects PII in resourceRegistrationSchema titles and custodyEventInputSchema locations', () => {
    const badResource = resourceRegistrationSchema.safeParse({
      title: 'Laptop call +2348031234567',
      description: 'Corporate laptop assessed for screen replacement.',
      categoryId: 'computers-laptops',
      condition: 'MINOR_FAULT',
      quantity: 1,
      countryCode: 'NG',
      region: 'Jigawa',
      city: 'Dutse',
      recoveryPreference: 'REPAIR',
      ownershipDeclared: true,
      evidenceReferences: [],
      contactPreferences: { allowInAppMessages: true },
      consentAccepted: true,
    });
    expect(badResource.success).toBe(false);

    const badCustody = custodyEventInputSchema.safeParse({
      eventType: 'COLLECTED',
      newCustodianId: 'partner-1',
      location: 'Plot 5 Kano Road, 11.7471, 9.3389',
      notes: 'Collected from hub dock.',
    });
    expect(badCustody.success).toBe(false);

    const okCustody = custodyEventInputSchema.safeParse({
      eventType: 'COLLECTED',
      newCustodianId: 'partner-1',
      location: 'Dutse, Jigawa, NG',
      notes: 'Collected from institutional hub.',
    });
    expect(okCustody.success).toBe(true);
  });

  it('sanitizes raw Firestore SDK permission/network error strings safely (F04-6)', () => {
    expect(
      sanitizeFirestoreError(new Error('FirebaseError: PERMISSION_DENIED'), 'Fallback'),
    ).toContain('restricted');
    expect(
      sanitizeFirestoreError(
        new Error('The query requires an index. https://console.firebase.google.com/v1/r/project/rebirth-os/firestore/indexes?foo=bar'),
        'Fallback',
      ),
    ).toBe('A required database index is not ready for this query. Please try again later or contact support.');
    expect(
      sanitizeFirestoreError(new Error('unavailable: backend unreachable'), 'Fallback'),
    ).toContain('Could not reach Cloud Firestore');
    expect(
      sanitizeFirestoreError(
        new Error('Firebase: error reading /databases/(default)/documents/passports/p-secret\n at stackTrace'),
        'Safe operation fallback.',
      ),
    ).toBe('Safe operation fallback.');
    expect(
      sanitizeFirestoreError(
        new Error('invalid-argument: Document field foo.bar has unsupported value'),
        'Safe operation fallback.',
      ),
    ).toBe(
      'The submitted data is invalid or contains an unsupported field value. Please check your entries and try again.',
    );
    expect(
      sanitizeFirestoreError(
        new Error('not-found: No document to update: users/secret-uid'),
        'Safe operation fallback.',
      ),
    ).toBe('The requested record could not be found or is no longer available.');
    expect(
      sanitizeFirestoreError(
        new Error('Some unprefixed internal failure leaking bucket gs://private-bucket'),
        'Safe operation fallback.',
      ),
    ).toBe('Safe operation fallback.');
    expect(
      sanitizeFirestoreError(
        new UserFacingValidationError('Provide an evidence rationale (at least 5 characters).'),
        'Safe operation fallback.',
      ),
    ).toBe('Provide an evidence rationale (at least 5 characters).');
    expect(sanitizeFirestoreError('opaque', 'Safe fallback')).toBe('Safe fallback');
  });

  it('detects case-insensitive, whitespace-obfuscated, and non-HTTP URI schemes without rejecting ordinary hardware specs (AUD-3B11-6)', () => {
    expect(detectPublicPiiIndicators('Laptop HTTPS://EVIL.TEST/LEAK')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('WWW.PHISH.NG')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('Mirror ftp://files.evil.ng/dump')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('Dump FTPS://STORAGE.NG/a')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('Link http ://obfuscated.ng')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('Link mailto:secret@evil.ng')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('Link tel:+2348031234567')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('Link javascript:alert(1)')).toContain('URL_LINK');
    expect(detectPublicPiiIndicators('Link www . evil.ng')).toContain('URL_LINK');
    expect(sanitizePublicResourceTitle('Dell ftp://evil.ng/a HtTpS://Evil.Test/Path Latitude')).toBe(
      'Dell [REDACTED] Latitude',
    );
    expect(detectPublicPiiIndicators('Dell Latitude +11.7562, -9.3389')).toContain('GPS_COORDINATES');
    // Ordinary device dimensions & hardware ratios must not false-positive
    expect(detectPublicPiiIndicators('Dell Latitude 15.6 inch Inspiron 16GB 2.40GHz')).toEqual([]);
    expect(detectPublicPiiIndicators('HP ProBook 450 G8 14.0-inch 16:9 2.3GHz')).toEqual([]);
    expect(detectPublicPiiIndicators('Laptop 2026-12-12')).not.toContain('GPS_COORDINATES');
  });

  it('redacts multiline emails, newline handles, DMS lowercase GPS, street titles, URLs, and manufacturer/model PII (DOM-P3/P4)', () => {
    // Multiline email + handle
    const multiLoc = sanitizePublicLocation('@abdul_dutse\nleak@example.com\nDutse, Jigawa, NG');
    expect(multiLoc).toBe('Dutse, Jigawa, NG');
    expect(multiLoc).not.toContain('leak@example.com');
    expect(multiLoc).not.toContain('@abdul_dutse');

    // Handle alone in single segment
    expect(sanitizePublicLocation('@johndoe_ng')).toBe('Coarse Region Only (Redacted)');

    // Lowercase & uppercase DMS GPS coordinates
    expect(sanitizePublicLocation("11°45'22\"n 9°20'15\"e, Dutse, Jigawa, NG")).toBe('Dutse, Jigawa, NG');
    expect(sanitizePublicLocation("11°45'22\"N, 9°20'15\"E, Dutse, Jigawa, NG")).toBe('Dutse, Jigawa, NG');

    // Resource title with GPS, Nigerian GRA street marker, Unicode zero-width + NFKC, URL, handle
    const cleanedTitle = sanitizePublicResourceTitle(
      'Dell Latitude 5420 at Plot 14 GRA 11.7562, 9.3389 https://t.me/leak @user_ng u\u200bser@test.ng +234 803 123 4567',
    );
    expect(cleanedTitle).toContain('Dell Latitude 5420');
    expect(cleanedTitle).not.toContain('11.7562');
    expect(cleanedTitle).not.toContain('Plot 14');
    expect(cleanedTitle).not.toContain('GRA');
    expect(cleanedTitle).not.toContain('t.me');
    expect(cleanedTitle).not.toContain('@user_ng');
    expect(cleanedTitle).not.toContain('@test.ng');
    expect(cleanedTitle).not.toContain('803');

    // NFKC fullwidth @ obfuscation
    expect(detectPublicPiiIndicators('admin\uff20company.ng')).toContain('EMAIL_ADDRESS');

    // Hardware manufacturer/model allowlist sanitizer
    expect(sanitizePublicHardwareField('Dell')).toBe('Dell');
    expect(sanitizePublicHardwareField('Latitude 5420')).toBe('Latitude 5420');
    expect(sanitizePublicHardwareField('Call +2348031234567 leak@example.com')).toBeNull();
    expect(sanitizePublicHardwareField('Plot 14 GRA Dutse')).toBeNull();
    expect(sanitizePublicHardwareField('@vendor_ng')).toBeNull();
  });
});
