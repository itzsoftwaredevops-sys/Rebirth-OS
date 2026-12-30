export const LOCK_INVENTORY_SCHEMA_VERSION = 'stage-c-inventory-v2' as const;
export const TIMELINE_INVENTORY_SCHEMA_VERSION = 'stage-c-timeline-inventory-v1' as const;

/**
 * Deterministic canonical JSON serializer (recursively sorts object keys, omits `undefined` properties)
 * so SHA-256 evidence digests match identically across browsers, Vitest, and Node preflight checks.
 */
export function canonicalJsonStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : canonicalJsonStringify(item))).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJsonStringify(obj[k])}`).join(',')}}`;
}

export async function sha256HexUtf8(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function extractDigestPayload(report: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(report)) {
    if (key === 'evidenceDigest') continue;
    clone[key] = val;
  }
  return clone;
}
