import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  type Firestore,
} from 'firebase/firestore';
import {
  LOCK_INVENTORY_SCHEMA_VERSION,
  canonicalJsonStringify,
  extractDigestPayload,
  sha256HexUtf8,
} from '@/domain/inventoryProvenance';
import {
  planPassportLockBackfillFromInventory,
  type BackingResourceReference,
  type ExistingPassportLockRecord,
  type PassportLockBackfillPlan,
} from '@/domain/passportLockMigration';
import type { DigitalRebirthPassport } from '@/domain/types';

export const DEFAULT_SCANNER_PAGE_SIZE = 100;
export const MAX_SCANNER_PAGE_SIZE = 500;
export const DEFAULT_MAX_PAGES_PER_COLLECTION = 1000;

export type InventoryCollectionName = 'passports' | 'resourcePassportLocks' | 'resources';

export type CollectionScanStatus =
  | 'COMPLETE'
  | 'COMPLETE_EMPTY'
  | 'INCOMPLETE_ERROR'
  | 'FAILED_REPEATED_CURSOR'
  | 'FAILED_PAGE_LIMIT';

export interface ScannedRawDocument {
  id: string;
  data: Record<string, unknown>;
}

export interface CollectionPageResponse {
  docs: ScannedRawDocument[];
  nextCursor: string | null;
  hasMore: boolean;
}

export type CollectionPageFetcher = (
  collectionName: InventoryCollectionName,
  cursor: string | null,
  pageSize: number,
) => Promise<CollectionPageResponse>;

export interface CollectionScanTelemetry {
  collection: InventoryCollectionName;
  documentsScanned: number;
  pagesProcessed: number;
  lastCursor: string | null;
  completed: boolean;
  emptyCollection: boolean;
  skippedRecords: number;
  failedPages: number;
  repeatedCursorDetected: boolean;
  status: CollectionScanStatus;
  error: string | null;
}

export interface PassportLockInventoryScanResult {
  schemaVersion: typeof LOCK_INVENTORY_SCHEMA_VERSION;
  projectId: string;
  releaseRef: string;
  scope: 'passports+locks' | 'passports+locks+resources';
  scannedAt: string;
  completed: boolean;
  status: 'COMPLETE' | 'COMPLETE_EMPTY' | 'INCOMPLETE';
  pageSize: number;
  collections: {
    passports: CollectionScanTelemetry;
    resourcePassportLocks: CollectionScanTelemetry;
    resources?: CollectionScanTelemetry;
  };
  totalDocumentsScanned: number;
  totalPagesProcessed: number;
  failedPages: number;
  skippedRecords: number;
  passports: DigitalRebirthPassport[];
  existingLocks: ExistingPassportLockRecord[];
  resources?: BackingResourceReference[];
  plan: PassportLockBackfillPlan;
  evidenceDigest: string;
}

export interface ScanPassportLockInventoryOptions {
  fetchPage: CollectionPageFetcher;
  projectId?: string;
  releaseRef?: string;
  scannedAt?: string;
  pageSize?: number;
  maxPagesPerCollection?: number;
  includeResources?: boolean;
}

function asStringOrDefault(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function toPassportRecord(raw: ScannedRawDocument): DigitalRebirthPassport {
  const d = raw.data;
  return {
    id: raw.id,
    resourceId: asStringOrDefault(d.resourceId),
    ownerUid: asStringOrDefault(d.ownerUid),
    organisationId:
      d.organisationId === null
        ? null
        : typeof d.organisationId === 'string'
          ? d.organisationId
          : '',
    passportNumber: asStringOrDefault(d.passportNumber),
    resourceTitle: asStringOrDefault(d.resourceTitle),
    categoryId: asStringOrDefault(d.categoryId),
    manufacturer: typeof d.manufacturer === 'string' ? d.manufacturer : null,
    model: typeof d.model === 'string' ? d.model : null,
    condition: (asStringOrDefault(d.condition, 'UNKNOWN') as DigitalRebirthPassport['condition']),
    currentStatus: (asStringOrDefault(
      d.currentStatus,
      'REGISTERED',
    ) as DigitalRebirthPassport['currentStatus']),
    currentCustodianId: asStringOrDefault(d.currentCustodianId),
    recoveryPartnerId: typeof d.recoveryPartnerId === 'string' ? d.recoveryPartnerId : null,
    verificationLevel: (asStringOrDefault(
      d.verificationLevel,
      'RECORDED',
    ) as DigitalRebirthPassport['verificationLevel']),
    finalOutcome:
      (typeof d.finalOutcome === 'string'
        ? d.finalOutcome
        : null) as DigitalRebirthPassport['finalOutcome'],
    publicVisibility:
      d.publicVisibility === 'PUBLIC' || d.publicVisibility === 'PRIVATE'
        ? d.publicVisibility
        : 'PRIVATE',
    latestEventHash: asStringOrDefault(d.latestEventHash),
    createdAt: asStringOrDefault(d.createdAt),
    updatedAt: asStringOrDefault(d.updatedAt),
  };
}

function toLockRecord(raw: ScannedRawDocument): ExistingPassportLockRecord {
  const d = raw.data;
  return {
    id: raw.id,
    resourceId: asStringOrDefault(d.resourceId),
    passportId: asStringOrDefault(d.passportId),
    passportNumber: typeof d.passportNumber === 'string' ? d.passportNumber : undefined,
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
    organisationId:
      d.organisationId === null || typeof d.organisationId === 'string'
        ? (d.organisationId as string | null)
        : undefined,
  };
}

function toBackingResource(raw: ScannedRawDocument): BackingResourceReference {
  const d = raw.data;
  return {
    id: raw.id,
    ownerUid: asStringOrDefault(d.ownerUid),
    organisationId:
      d.organisationId === null
        ? null
        : typeof d.organisationId === 'string'
          ? d.organisationId
          : null,
  };
}

async function scanCollectionBounded(
  collectionName: InventoryCollectionName,
  fetchPage: CollectionPageFetcher,
  pageSize: number,
  maxPages: number,
): Promise<{ telemetry: CollectionScanTelemetry; docs: ScannedRawDocument[] }> {
  const docs: ScannedRawDocument[] = [];
  const seenCursors = new Set<string>();
  const seenDocIds = new Set<string>();

  let cursor: string | null = null;
  let pagesProcessed = 0;
  let skippedRecords = 0;
  let failedPages = 0;
  let repeatedCursorDetected = false;
  let lastCursor: string | null = null;
  let status: CollectionScanStatus = 'COMPLETE';
  let errorMessage: string | null = null;
  let completed = false;

  while (true) {
    if (pagesProcessed >= maxPages) {
      status = 'FAILED_PAGE_LIMIT';
      errorMessage = `Collection ${collectionName} exceeded maxPagesPerCollection (${maxPages}).`;
      completed = false;
      break;
    }

    let page: CollectionPageResponse;
    try {
      page = await fetchPage(collectionName, cursor, pageSize);
      pagesProcessed += 1;
    } catch (err) {
      failedPages += 1;
      status = 'INCOMPLETE_ERROR';
      errorMessage =
        err instanceof Error
          ? err.message
          : `Failed reading ${collectionName} at cursor ${cursor ?? '<start>'}.`;
      completed = false;
      break;
    }

    if (!page || !Array.isArray(page.docs)) {
      failedPages += 1;
      status = 'INCOMPLETE_ERROR';
      errorMessage = `Malformed page response while scanning ${collectionName}.`;
      completed = false;
      break;
    }

    if (page.docs.length === 0) {
      if (page.hasMore) {
        failedPages += 1;
        status = 'INCOMPLETE_ERROR';
        errorMessage = `Collection ${collectionName} returned 0 docs with hasMore=true (stalled pagination).`;
        completed = false;
        break;
      }
      completed = true;
      status = docs.length === 0 ? 'COMPLETE_EMPTY' : 'COMPLETE';
      break;
    }

    let duplicateDocFoundInPage = false;
    for (const rawDoc of page.docs) {
      if (!rawDoc || typeof rawDoc.id !== 'string' || !rawDoc.data || typeof rawDoc.data !== 'object') {
        skippedRecords += 1;
        continue;
      }
      if (seenDocIds.has(rawDoc.id)) {
        duplicateDocFoundInPage = true;
        break;
      }
      seenDocIds.add(rawDoc.id);
      docs.push(rawDoc);
    }

    if (duplicateDocFoundInPage) {
      repeatedCursorDetected = true;
      status = 'FAILED_REPEATED_CURSOR';
      errorMessage = `Repeated document ID encountered across pages while scanning ${collectionName}.`;
      completed = false;
      break;
    }

    const derivedCursor =
      page.nextCursor ?? page.docs[page.docs.length - 1]?.id ?? null;

    if (!page.hasMore) {
      lastCursor = derivedCursor;
      completed = skippedRecords === 0;
      status = completed ? 'COMPLETE' : 'INCOMPLETE_ERROR';
      if (!completed && !errorMessage) {
        errorMessage = `Collection ${collectionName} skipped ${skippedRecords} malformed snapshot entry(s).`;
      }
      break;
    }

    if (!derivedCursor || derivedCursor === cursor || seenCursors.has(derivedCursor)) {
      repeatedCursorDetected = true;
      lastCursor = derivedCursor;
      status = 'FAILED_REPEATED_CURSOR';
      errorMessage = `Repeated or missing cursor (${derivedCursor ?? 'null'}) detected while scanning ${collectionName}.`;
      completed = false;
      break;
    }

    seenCursors.add(derivedCursor);
    cursor = derivedCursor;
    lastCursor = derivedCursor;
  }

  return {
    docs,
    telemetry: {
      collection: collectionName,
      documentsScanned: docs.length,
      pagesProcessed,
      lastCursor,
      completed,
      emptyCollection: completed && docs.length === 0,
      skippedRecords,
      failedPages,
      repeatedCursorDetected,
      status,
      error: errorMessage,
    },
  };
}

/**
 * Builds a bounded Firestore read-only page fetcher ordered deterministically by `__name__`
 * (`documentId()`). Never mutates Firestore state.
 */
export function createFirestorePageFetcher(db: Firestore): CollectionPageFetcher {
  return async (collectionName, cursor, pageSize) => {
    const colRef = collection(db, collectionName);
    const q = cursor
      ? query(colRef, orderBy(documentId()), startAfter(cursor), limit(pageSize))
      : query(colRef, orderBy(documentId()), limit(pageSize));
    const snap = await getDocs(q);
    const docs: ScannedRawDocument[] = snap.docs.map((d) => ({
      id: d.id,
      data: d.data() as Record<string, unknown>,
    }));
    const lastId = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1]!.id : null;
    return {
      docs,
      nextCursor: lastId,
      hasMore: snap.docs.length === pageSize,
    };
  };
}

/**
 * Executes a bounded, read-only paginated inventory scan across `passports`,
 * `resourcePassportLocks`, and optionally `resources`, feeding a fail-closed
 * `PassportLockBackfillPlan` only when all collections complete with zero page errors
 * and zero repeated cursors.
 */
export async function scanPassportLockInventory(
  options: ScanPassportLockInventoryOptions,
): Promise<PassportLockInventoryScanResult> {
  const pageSize = options.pageSize ?? DEFAULT_SCANNER_PAGE_SIZE;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_SCANNER_PAGE_SIZE) {
    throw new Error(
      `Invalid scanner pageSize (${pageSize}). Must be an integer between 1 and ${MAX_SCANNER_PAGE_SIZE}.`,
    );
  }
  const maxPages = options.maxPagesPerCollection ?? DEFAULT_MAX_PAGES_PER_COLLECTION;
  if (!Number.isInteger(maxPages) || maxPages < 1) {
    throw new Error(`Invalid maxPagesPerCollection (${maxPages}).`);
  }

  const includeResources = options.includeResources !== false;

  const passportsResult = await scanCollectionBounded(
    'passports',
    options.fetchPage,
    pageSize,
    maxPages,
  );
  const locksResult = await scanCollectionBounded(
    'resourcePassportLocks',
    options.fetchPage,
    pageSize,
    maxPages,
  );
  const resourcesResult = includeResources
    ? await scanCollectionBounded('resources', options.fetchPage, pageSize, maxPages)
    : null;

  const passports = passportsResult.docs.map(toPassportRecord);
  const existingLocks = locksResult.docs.map(toLockRecord);
  const resources = resourcesResult ? resourcesResult.docs.map(toBackingResource) : undefined;

  const telemetries: CollectionScanTelemetry[] = [
    passportsResult.telemetry,
    locksResult.telemetry,
    ...(resourcesResult ? [resourcesResult.telemetry] : []),
  ];

  const completed = telemetries.every((t) => t.completed);
  const failedPages = telemetries.reduce((sum, t) => sum + t.failedPages, 0);
  const skippedRecords = telemetries.reduce((sum, t) => sum + t.skippedRecords, 0);
  const totalDocumentsScanned = telemetries.reduce((sum, t) => sum + t.documentsScanned, 0);
  const totalPagesProcessed = telemetries.reduce((sum, t) => sum + t.pagesProcessed, 0);
  const firstError = telemetries.find((t) => t.error)?.error ?? null;

  const allEmpty = completed && totalDocumentsScanned === 0;
  const status: PassportLockInventoryScanResult['status'] = !completed
    ? 'INCOMPLETE'
    : allEmpty
      ? 'COMPLETE_EMPTY'
      : 'COMPLETE';

  const plan = planPassportLockBackfillFromInventory({
    completed,
    failedPages,
    skippedRecords,
    error: firstError,
    passports,
    existingLocks,
    resources,
  });

  const baseResult = {
    schemaVersion: LOCK_INVENTORY_SCHEMA_VERSION,
    projectId: options.projectId ?? 'rebirth-os',
    releaseRef: options.releaseRef ?? '2feb021b41c02c3e832112eb8378da95ab65c7e8',
    scope: (includeResources ? 'passports+locks+resources' : 'passports+locks') as
      | 'passports+locks'
      | 'passports+locks+resources',
    scannedAt: options.scannedAt ?? new Date().toISOString(),
    completed,
    status,
    pageSize,
    collections: {
      passports: passportsResult.telemetry,
      resourcePassportLocks: locksResult.telemetry,
      ...(resourcesResult ? { resources: resourcesResult.telemetry } : {}),
    },
    totalDocumentsScanned,
    totalPagesProcessed,
    failedPages,
    skippedRecords,
    passports,
    existingLocks,
    ...(resources !== undefined ? { resources } : {}),
    plan,
  };

  const evidenceDigest = await sha256HexUtf8(
    canonicalJsonStringify(extractDigestPayload(baseResult as unknown as Record<string, unknown>)),
  );

  return {
    ...baseResult,
    evidenceDigest,
  };
}
