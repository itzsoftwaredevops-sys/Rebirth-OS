const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_PATTERN = /(?:\+?\d[\d\s\-()./]{6,}\d)/;
const GPS_COORD_PATTERN =
  /(?:(?:^|[^\d.])[+-]?(?:[0-8]?\d|90)\.\d{2,}\s*[,;\s]\s*[+-]?(?:1[0-7]\d|180|[0-9]?\d)\.\d{2,}(?:[^\d.]|$)|\d{1,3}°\s*\d{1,2}'\s*\d{1,2}(?:\.\d+)?"\s*[NSns](?:\s*[,;\s]\s*\d{1,3}°\s*\d{1,2}'\s*\d{1,2}(?:\.\d+)?"\s*[EWew])?)/i;
const STREET_ADDRESS_PATTERN =
  /\b(?:plot|house|no\.?|street|str\.?|road|rd\.?|avenue|ave\.?|close|crescent|lane|way|gra|estate|quarters|qtrs|layout|extension|phase|flat|suite|shop|plaza|junction|opposite|behind|bldg|block|p\.?o\.?\s*box)\b/i;
const TITLE_ADDRESS_PHRASE_PATTERN =
  /(?:\bat\s+)?\b(?:plot|house|street|str\.?|road|rd\.?|avenue|ave\.?|close|crescent|lane|way|gra|estate|quarters|qtrs|layout|extension|phase|flat|suite|shop|plaza|junction|opposite|behind|bldg|block|p\.?o\.?\s*box)\b(?:\s+[A-Z0-9#-]+){0,3}/gi;
const CONTACT_HINT_PATTERN = /\b(?:call|whatsapp|contact|phone|tel|reach\s+me|dm\s+me)\b/i;
const URL_PATTERN =
  /(?:[a-z][a-z0-9+.-]*\s*:\s*\/\/\S+|(?:^|[^a-z0-9])(?:mailto|tel|sms|javascript|vbscript|data)\s*:\S+|\bwww\s*\.\s*\S+|\b(?:wa\.me|t\.me|bit\.ly|tinyurl\.com)\/\S+)/i;
const URL_REPLACE_PATTERN =
  /(?:[a-z][a-z0-9+.-]*\s*:\s*\/\/\S+|(?:mailto|tel|sms|javascript|vbscript|data)\s*:\S+|\bwww\s*\.\s*\S+|\b(?:wa\.me|t\.me|bit\.ly|tinyurl\.com)\/\S+)/gi;
const SOCIAL_HANDLE_PATTERN = /(?:^|\s)@[a-z0-9_.]{3,30}\b/i;

function normalizeForPiiCheck(value: string): string {
  return value.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

/**
 * Checks whether user-entered text contains patterns indicative of personal or precise
 * location PII (emails, phone numbers, coordinates, street/Nigerian address markers, URLs, handles).
 */
export function detectPublicPiiIndicators(value: string): string[] {
  const trimmed = normalizeForPiiCheck(value);
  if (!trimmed) return [];

  const flags: string[] = [];
  if (EMAIL_PATTERN.test(trimmed)) flags.push('EMAIL_ADDRESS');
  if (PHONE_PATTERN.test(trimmed)) flags.push('PHONE_NUMBER');
  if (GPS_COORD_PATTERN.test(trimmed)) flags.push('GPS_COORDINATES');
  if (STREET_ADDRESS_PATTERN.test(trimmed)) flags.push('STREET_ADDRESS');
  if (CONTACT_HINT_PATTERN.test(trimmed)) flags.push('CONTACT_PROMPT');
  if (URL_PATTERN.test(trimmed)) flags.push('URL_LINK');
  if (SOCIAL_HANDLE_PATTERN.test(trimmed)) flags.push('SOCIAL_HANDLE');
  return flags;
}

/**
 * Redacts personal/contact, GPS, URL, handle, and street-address tokens from public
 * Digital Rebirth Passport resource titles while keeping device hardware descriptors intact.
 */
export function sanitizePublicResourceTitle(
  title: string,
  fallbackLabel = 'Registered EEE Asset',
): string {
  const normalized = normalizeForPiiCheck(title).replace(/[\r\n]+/g, ' ');
  const cleaned = normalized
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED]')
    .replace(URL_REPLACE_PATTERN, '[REDACTED]')
    .replace(/(^|[^\d.])([+-]?(?:[0-8]?\d|90)\.\d{2,}\s*[,;\s]\s*[+-]?(?:1[0-7]\d|180|[0-9]?\d)\.\d{2,})(?=[^\d.]|$)/g, '$1[REDACTED]')
    .replace(/\d{1,3}°\s*\d{1,2}'\s*\d{1,2}(?:\.\d+)?"\s*[NSEW][^,]*/gi, '[REDACTED]')
    .replace(/(?:\+?\d[\d\s\-()./]{6,}\d)/g, '[REDACTED]')
    .replace(/(^|\s)@[a-z0-9_.]{3,30}\b/gi, '$1[REDACTED]')
    .replace(TITLE_ADDRESS_PHRASE_PATTERN, '[REDACTED]')
    .replace(/\b(?:call|whatsapp|contact|phone|tel|dm\s+me)\s*[:\-]?\s*\[?REDACTED\]?/gi, '')
    .replace(/(?:\s*\[REDACTED\]\s*){2,}/g, ' [REDACTED] ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned || cleaned === '[REDACTED]') {
    return fallbackLabel;
  }
  return cleaned.slice(0, 140);
}

/**
 * Sanitizes public hardware metadata (`manufacturer`, `model`) strictly under the public
 * allowlist: drops values containing detected PII indicators (`EMAIL_ADDRESS`, `PHONE_NUMBER`,
 * `GPS_COORDINATES`, `STREET_ADDRESS`, `URL_LINK`, `SOCIAL_HANDLE`, `CONTACT_PROMPT`).
 */
export function sanitizePublicHardwareField(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const normalized = normalizeForPiiCheck(value).replace(/[\r\n]+/g, ' ');
  if (!normalized) return null;
  if (detectPublicPiiIndicators(normalized).length > 0) {
    return null;
  }
  return normalized.slice(0, 80);
}

/**
 * Formats structured City / State-Region / Country Code fields into standard public granularity.
 */
export function formatPublicLocation(city: string, region: string, countryCode: string): string {
  const parts = [city.trim(), region.trim(), countryCode.trim().toUpperCase()].filter(Boolean);
  return parts.join(', ');
}

/**
 * Strips street/plot markers, coordinates (decimal & lowercase/uppercase DMS), handles,
 * emails, URLs, and phone digits from public custody event locations, preserving coarse City/State/Country.
 */
export function sanitizePublicLocation(rawLocation: string): string {
  const withoutPii = normalizeForPiiCheck(rawLocation)
    .replace(/[\r\n]+/g, ', ')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '')
    .replace(URL_REPLACE_PATTERN, '')
    .replace(/(^|\s)@[a-z0-9_.]{2,30}\b/gi, '$1')
    .replace(/(^|[^\d.])([+-]?(?:[0-8]?\d|90)\.\d{2,}\s*[,;\s]\s*[+-]?(?:1[0-7]\d|180|[0-9]?\d)\.\d{2,})(?=[^\d.]|$)/g, '$1')
    .replace(/\d{1,3}°\s*\d{1,2}'\s*\d{1,2}(?:\.\d+)?"\s*[NSEW](?:[^,]*)?/gi, '')
    .replace(/(?:\+?\d[\d\s\-()./]{6,}\d)/g, '');

  const segments = withoutPii
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !STREET_ADDRESS_PATTERN.test(s) && !CONTACT_HINT_PATTERN.test(s));

  if (segments.length >= 2) {
    return segments.slice(-3).join(', ');
  }
  if (segments.length === 1) {
    return segments[0];
  }
  return 'Coarse Region Only (Redacted)';
}

const INTERNAL_ERROR_LEAK_PATTERN =
  /(?:https?:\/\/|console\.firebase|googleapis\.com|rebirth-os|\/documents\/|projects?\/|firebase|firestore|grpc|code[:=]|[\r\n]|\bat\s+(?:[A-Za-z0-9_.$<>\[\]]+\s*\(|\S+\.(?:[cm]?[jt]sx?|mjs):\d+)|\b[a-z]+\/[a-z0-9_-]{3,}\b|invalid-argument|document\s+field)/i;

/**
 * Explicit error class for safe domain/form validation messages that are intentionally
 * written for end users and guaranteed free of internal infrastructure details.
 */
export class UserFacingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserFacingValidationError';
  }
}

/**
 * Formats ISO strings or Firestore Timestamp objects cleanly for UI & CSV display
 * without mutating raw stored values in transaction state.
 */
export function formatFirestoreTimestamp(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    const withToDate = value as { toDate?: () => Date; seconds?: number };
    if (typeof withToDate.toDate === 'function') {
      return withToDate.toDate().toISOString();
    }
    if (typeof withToDate.seconds === 'number' && Number.isFinite(withToDate.seconds)) {
      return new Date(withToDate.seconds * 1000).toISOString();
    }
  }
  return '';
}

/**
 * Maps raw Firebase / Firestore SDK errors to non-leaky, fail-closed user messages (`RT-ERR-1`).
 * Never passes through raw SDK error strings merely because they lack a known prefix.
 */
export function sanitizeFirestoreError(error: unknown, fallback: string): string {
  if (error instanceof UserFacingValidationError) {
    const safeMsg = error.message.trim();
    if (safeMsg && !INTERNAL_ERROR_LEAK_PATTERN.test(safeMsg)) {
      return safeMsg;
    }
    return fallback;
  }

  if (!(error instanceof Error)) {
    return fallback;
  }

  const codeValue = (error as { code?: unknown }).code;
  const codeLower = typeof codeValue === 'string' ? codeValue.toLowerCase() : '';
  const msgLower = error.message.toLowerCase();
  const combined = `${codeLower} ${msgLower}`;

  if (combined.includes('requires an index') || (combined.includes('failed') && combined.includes('index'))) {
    return 'A required database index is not ready for this query. Please try again later or contact support.';
  }
  if (
    combined.includes('permission-denied') ||
    combined.includes('permission_denied') ||
    combined.includes('missing or insufficient permissions') ||
    combined.includes('unauthenticated')
  ) {
    return 'This action is restricted by your role, organisation scope, or current record lock.';
  }
  if (
    combined.includes('invalid-argument') ||
    combined.includes('invalid_argument') ||
    combined.includes('invalid data') ||
    combined.includes('unsupported value') ||
    combined.includes('document field')
  ) {
    return 'The submitted data is invalid or contains an unsupported field value. Please check your entries and try again.';
  }
  if (
    combined.includes('not-found') ||
    combined.includes('not_found') ||
    combined.includes('no document to update')
  ) {
    return 'The requested record could not be found or is no longer available.';
  }
  if (
    combined.includes('unavailable') ||
    combined.includes('network') ||
    combined.includes('offline') ||
    combined.includes('deadline-exceeded') ||
    combined.includes('resource-exhausted')
  ) {
    return 'Could not reach Cloud Firestore cleanly. Check your connection and try again.';
  }
  if (
    combined.includes('aborted') ||
    combined.includes('failed-precondition') ||
    combined.includes('failed_precondition') ||
    combined.includes('already-exists')
  ) {
    return 'The record changed concurrently or failed a server precondition. Refresh and try again.';
  }

  // Fail closed: never return unrecognised raw messages verbatim
  return fallback;
}
