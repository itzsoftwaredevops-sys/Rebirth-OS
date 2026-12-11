import { v4 as uuidv4 } from 'uuid';
import type { CustodyEvent } from './types';

export const DRP_ID_REGEX = /^REB-[A-Z]{2}-\d{4}-[A-Z0-9]{6,12}$/;
export const CUSTODY_EVENT_SCHEMA_VERSION = '1.0';
export const GENESIS_EVENT_HASH = 'GENESIS';

export function generatePassportNumber(
  countryCode: string,
  date: Date = new Date(),
  sequenceOrSuffix?: string | number,
): string {
  const normalizedCountry = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalizedCountry)) {
    throw new Error('Country code must be a valid 2-letter ISO code.');
  }
  const year = date.getUTCFullYear();
  const suffix =
    sequenceOrSuffix !== undefined
      ? String(sequenceOrSuffix).trim().toUpperCase().padStart(6, '0')
      : uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase();

  const passportNumber = `REB-${normalizedCountry}-${year}-${suffix}`;
  if (!DRP_ID_REGEX.test(passportNumber)) {
    throw new Error(`Generated invalid passport number: ${passportNumber}`);
  }
  return passportNumber;
}

export function isValidPassportNumber(value: string): boolean {
  return DRP_ID_REGEX.test(value);
}

export type CanonicalCustodyEventInput = Omit<CustodyEvent, 'id' | 'eventHash'>;

export function serializeCanonicalCustodyEvent(input: CanonicalCustodyEventInput): string {
  const canonical = {
    actorUid: input.actorUid,
    evidenceReference: input.evidenceReference ?? null,
    eventType: input.eventType,
    location: input.location.trim(),
    newCustodianId: input.newCustodianId,
    notes: input.notes.trim(),
    organisationId: input.organisationId ?? null,
    passportId: input.passportId,
    previousCustodianId: input.previousCustodianId,
    previousEventHash: input.previousEventHash,
    schemaVersion: input.schemaVersion,
    timestamp: input.timestamp,
    verificationLevel: input.verificationLevel,
  };
  return JSON.stringify(canonical);
}

export async function computeCustodyEventHash(input: CanonicalCustodyEventInput): Promise<string> {
  const payload = serializeCanonicalCustodyEvent(input);
  const encoded = new TextEncoder().encode(payload);
  const digestBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digestBuffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyCustodyEventChain(
  events: readonly CustodyEvent[],
): Promise<{ valid: boolean; brokenAtIndex: number | null }> {
  let expectedPreviousHash = GENESIS_EVENT_HASH;

  for (let i = 0; i < events.length; i += 1) {
    const event = events[i];
    if (event.previousEventHash !== expectedPreviousHash) {
      return { valid: false, brokenAtIndex: i };
    }

    const { id: _id, eventHash, ...canonicalInput } = event;
    const recomputed = await computeCustodyEventHash(canonicalInput);
    if (recomputed !== eventHash) {
      return { valid: false, brokenAtIndex: i };
    }

    expectedPreviousHash = eventHash;
  }

  return { valid: true, brokenAtIndex: null };
}
