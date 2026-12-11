import { describe, expect, it } from 'vitest';
import {
  CUSTODY_EVENT_SCHEMA_VERSION,
  GENESIS_EVENT_HASH,
  computeCustodyEventHash,
  generatePassportNumber,
  isValidPassportNumber,
  verifyCustodyEventChain,
} from '@/domain/passport';
import type { CustodyEvent } from '@/domain/types';

describe('Digital Rebirth Passport ID & SHA-256 chain', () => {
  it('generates globally formatted REB-COUNTRY-YEAR-UNIQUEID identifiers', () => {
    const fixedDate = new Date('2027-03-15T10:00:00Z');
    const id = generatePassportNumber('ng', fixedDate, 104);
    expect(id).toBe('REB-NG-2027-000104');
    expect(isValidPassportNumber(id)).toBe(true);

    const randomId = generatePassportNumber('GB', fixedDate);
    expect(isValidPassportNumber(randomId)).toBe(true);
    expect(randomId.startsWith('REB-GB-2027-')).toBe(true);
  });

  it('rejects invalid country codes', () => {
    expect(() => generatePassportNumber('NGA')).toThrow();
    expect(isValidPassportNumber('INVALID-ID')).toBe(false);
  });

  it('verifies an untampered custody event chain and detects tampering', async () => {
    const base1 = {
      passportId: 'pass-1',
      eventType: 'REGISTERED' as const,
      previousCustodianId: 'user-1',
      newCustodianId: 'user-1',
      actorUid: 'user-1',
      organisationId: 'org-1',
      timestamp: '2026-12-11T01:00:00.000Z',
      location: 'Ikeja, Lagos',
      evidenceReference: 'photo-ref-1',
      notes: 'Initial asset intake',
      verificationLevel: 'RECORDED' as const,
      previousEventHash: GENESIS_EVENT_HASH,
      schemaVersion: CUSTODY_EVENT_SCHEMA_VERSION,
    };
    const hash1 = await computeCustodyEventHash(base1);
    const event1: CustodyEvent = { id: 'ev-1', ...base1, eventHash: hash1 };

    const base2 = {
      passportId: 'pass-1',
      eventType: 'COLLECTED' as const,
      previousCustodianId: 'user-1',
      newCustodianId: 'partner-1',
      actorUid: 'partner-user-1',
      organisationId: 'org-partner-1',
      timestamp: '2026-12-12T09:30:00.000Z',
      location: 'Yaba, Lagos',
      evidenceReference: 'handover-slip-2',
      notes: 'Collected by verified partner',
      verificationLevel: 'ATTESTED' as const,
      previousEventHash: hash1,
      schemaVersion: CUSTODY_EVENT_SCHEMA_VERSION,
    };
    const hash2 = await computeCustodyEventHash(base2);
    const event2: CustodyEvent = { id: 'ev-2', ...base2, eventHash: hash2 };

    const validCheck = await verifyCustodyEventChain([event1, event2]);
    expect(validCheck).toEqual({ valid: true, brokenAtIndex: null });

    const tamperedEvent2: CustodyEvent = { ...event2, notes: 'Altered notes' };
    const tamperedCheck = await verifyCustodyEventChain([event1, tamperedEvent2]);
    expect(tamperedCheck).toEqual({ valid: false, brokenAtIndex: 1 });
  });
});
