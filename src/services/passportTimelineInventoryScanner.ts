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
  TIMELINE_INVENTORY_SCHEMA_VERSION,
  canonicalJsonStringify,
  extractDigestPayload,
  sha256HexUtf8,
} from '@/domain/inventoryProvenance';
import {
  planPublicTimelineMigration,
  type PrivateCustodyEventRef,
  type PublicEventMirrorRecord,
  type PublicPassportProjectionRecord,
  type TimelineMigrationPlan,
} from '@/domain/passportTimelineMigration';
import type { DigitalRebirthPassport } from '@/domain/types';

export const DEFAULT_TIMELINE_PAGE_SIZE = 100;
export const MAX_TIMELINE_PAGE_SIZE = 500;
export const DEFAULT_TIMELINE_MAX_PAGES = 1000;

export interface TimelinePageDoc {
  id: string;
  data: Record<string, unknown>;
}

export interface TimelinePageResponse {
  docs: TimelinePageDoc[];
  nextCursor: string | null;
  hasMore: boolean;
}

export type TimelineCollectionKind =
  | 'publicPassports'
  | 'publicEvents'
  | 'passports'
  | 'privateEvents';

export type TimelinePageFetcher = (
  kind: TimelineCollectionKind,
  parentId: string | null,
  cursor: string | null,
  pageSize: number,
) => Promise<TimelinePageResponse>;

export interface TimelineScanTelemetry {
  scope: string;
  documentsScanned: number;
  pagesProcessed: number;
  completed: boolean;
  failedPages: number;
  skippedRecords: number;
  repeatedCursorDetected: boolean;
  error: string | null;
}

export interface PassportTimelineInventoryScanResult {
  schemaVersion: typeof TIMELINE_INVENTORY_SCHEMA_VERSION;
  projectId: string;
  releaseRef: string;
  scope: 'publicPassports+events+backing';
  scannedAt: string;
  completed: boolean;
  status: 'COMPLETE' | 'COMPLETE_EMPTY' | 'INCOMPLETE';
  pageSize: number;
  totalDocumentsScanned: number;
  totalPagesProcessed: number;
  failedPages: number;
  skippedRecords: number;
  collections: {
    publicPassports: TimelineScanTelemetry;
    publicEvents: TimelineScanTelemetry;
    passports: TimelineScanTelemetry;
    privateEvents: TimelineScanTelemetry;
  };
  plan: TimelineMigrationPlan;
  evidenceDigest: string;
}

async function scanPages(
  kind: TimelineCollectionKind,
  parentId: string | null,
  fetchPage: TimelinePageFetcher,
  pageSize: number,
  maxPages: number,
): Promise<{ docs: TimelinePageDoc[]; telemetry: TimelineScanTelemetry }> {
  const docs: TimelinePageDoc[] = [];
  const seenCursors = new Set<string>();
  const seenIds = new Set<string>();
  let cursor: string | null = null;
  let pagesProcessed = 0;
  let failedPages = 0;
  let skippedRecords = 0;
  let repeatedCursorDetected = false;
  let error: string | null = null;
  let completed = false;

  while (true) {
    if (pagesProcessed >= maxPages) {
      error = `${kind}${parentId ? `/${parentId}` : ''} exceeded maxPages (${maxPages}).`;
      break;
    }
    let page: TimelinePageResponse;
    try {
      page = await fetchPage(kind, parentId, cursor, pageSize);
      pagesProcessed += 1;
    } catch (err) {
      failedPages += 1;
      error = err instanceof Error ? err.message : `Failed scanning ${kind}.`;
      break;
    }
    if (!page || !Array.isArray(page.docs)) {
      failedPages += 1;
      error = `Malformed page response for ${kind}.`;
      break;
    }
    if (page.docs.length === 0) {
      if (page.hasMore) {
        failedPages += 1;
        error = `Stalled pagination (0 docs with hasMore=true) for ${kind}.`;
        break;
      }
      completed = skippedRecords === 0;
      break;
    }
    let dupFound = false;
    for (const d of page.docs) {
      if (!d || typeof d.id !== 'string' || !d.data || typeof d.data !== 'object') {
        skippedRecords += 1;
        continue;
      }
      if (seenIds.has(d.id)) {
        dupFound = true;
        break;
      }
      seenIds.add(d.id);
      docs.push(d);
    }
    if (dupFound) {
      repeatedCursorDetected = true;
      error = `Duplicate document ID detected while scanning ${kind}.`;
      break;
    }
    const nextCursor = page.nextCursor ?? page.docs[page.docs.length - 1]?.id ?? null;
    if (!page.hasMore) {
      completed = skippedRecords === 0;
      break;
    }
    if (!nextCursor || nextCursor === cursor || seenCursors.has(nextCursor)) {
      repeatedCursorDetected = true;
      error = `Repeated cursor detected while scanning ${kind}.`;
      break;
    }
    seenCursors.add(nextCursor);
    cursor = nextCursor;
  }

  return {
    docs,
    telemetry: {
      scope: parentId ? `${kind}:${parentId}` : kind,
      documentsScanned: docs.length,
      pagesProcessed,
      completed,
      failedPages,
      skippedRecords,
      repeatedCursorDetected,
      error,
    },
  };
}

export function createFirestoreTimelinePageFetcher(db: Firestore): TimelinePageFetcher {
  return async (kind, parentId, cursor, pageSize) => {
    const ref =
      kind === 'publicPassports'
        ? collection(db, 'publicPassports')
        : kind === 'publicEvents'
          ? collection(db, 'publicPassports', parentId!, 'events')
          : kind === 'passports'
            ? collection(db, 'passports')
            : collection(db, 'passports', parentId!, 'events');
    const q = cursor
      ? query(ref, orderBy(documentId()), startAfter(cursor), limit(pageSize))
      : query(ref, orderBy(documentId()), limit(pageSize));
    const snap = await getDocs(q);
    const docs = snap.docs.map((d) => ({
      id: d.id,
      data: d.data() as Record<string, unknown>,
    }));
    return {
      docs,
      nextCursor: docs.length > 0 ? docs[docs.length - 1]!.id : null,
      hasMore: docs.length === pageSize,
    };
  };
}

function mergeTelemetry(scope: string, list: readonly TimelineScanTelemetry[]): TimelineScanTelemetry {
  return {
    scope,
    documentsScanned: list.reduce((s, t) => s + t.documentsScanned, 0),
    pagesProcessed: list.reduce((s, t) => s + t.pagesProcessed, 0),
    completed: list.every((t) => t.completed),
    failedPages: list.reduce((s, t) => s + t.failedPages, 0),
    skippedRecords: list.reduce((s, t) => s + t.skippedRecords, 0),
    repeatedCursorDetected: list.some((t) => t.repeatedCursorDetected),
    error: list.find((t) => t.error)?.error ?? null,
  };
}

function asStr(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

/**
 * Bounded, read-only paginated inventory scanner for `publicPassports`, `publicPassports/{num}/events`,
 * backing `passports`, and `passports/{id}/events` (`AUD-3B13-2`). Detects concurrent mid-scan changes
 * when optional `updatedAt` changes between projection read and verification re-read callback.
 */
export async function scanPassportTimelineInventory(options: {
  fetchPage: TimelinePageFetcher;
  projectId?: string;
  releaseRef?: string;
  scannedAt?: string;
  pageSize?: number;
  maxPagesPerCollection?: number;
  recheckUpdatedAt?: (passportNumber: string) => Promise<string | null>;
}): Promise<PassportTimelineInventoryScanResult> {
  const pageSize = options.pageSize ?? DEFAULT_TIMELINE_PAGE_SIZE;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_TIMELINE_PAGE_SIZE) {
    throw new Error(`Invalid timeline scanner pageSize (${pageSize}). Must be 1..${MAX_TIMELINE_PAGE_SIZE}.`);
  }
  const maxPages = options.maxPagesPerCollection ?? DEFAULT_TIMELINE_MAX_PAGES;
  const projectId = options.projectId ?? 'rebirth-os';
  const releaseRef = options.releaseRef ?? '2feb021b41c02c3e832112eb8378da95ab65c7e8';
  const scannedAt = options.scannedAt ?? new Date().toISOString();

  const pubScan = await scanPages('publicPassports', null, options.fetchPage, pageSize, maxPages);
  const privPassportsScan = await scanPages('passports', null, options.fetchPage, pageSize, maxPages);

  const publicPassports: PublicPassportProjectionRecord[] = pubScan.docs.map((d) => ({
    passportNumber: d.id,
    passportId: asStr(d.data.passportId),
    ...(Object.prototype.hasOwnProperty.call(d.data, 'publicEventIds')
      ? { publicEventIds: d.data.publicEventIds }
      : {}),
    updatedAt: typeof d.data.updatedAt === 'string' ? d.data.updatedAt : undefined,
  }));

  const backingPassportsById: Record<
    string,
    Pick<DigitalRebirthPassport, 'id' | 'passportNumber' | 'publicVisibility' | 'currentStatus' | 'updatedAt'>
  > = {};
  for (const d of privPassportsScan.docs) {
    backingPassportsById[d.id] = {
      id: d.id,
      passportNumber: asStr(d.data.passportNumber),
      publicVisibility: d.data.publicVisibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE',
      currentStatus: asStr(d.data.currentStatus, 'REGISTERED') as DigitalRebirthPassport['currentStatus'],
      updatedAt: asStr(d.data.updatedAt),
    };
  }

  const publicEventsByNumber: Record<string, PublicEventMirrorRecord[]> = {};
  const privateEventsByPassportId: Record<string, PrivateCustodyEventRef[]> = {};
  const pubEventTelemetries: TimelineScanTelemetry[] = [];
  const privEventTelemetries: TimelineScanTelemetry[] = [];
  const concurrentChanges: string[] = [];

  for (const proj of publicPassports) {
    const pubEvRes = await scanPages(
      'publicEvents',
      proj.passportNumber,
      options.fetchPage,
      pageSize,
      maxPages,
    );
    pubEventTelemetries.push(pubEvRes.telemetry);
    publicEventsByNumber[proj.passportNumber] = pubEvRes.docs.map((d) => ({
      id: d.id,
      eventHash: asStr(d.data.eventHash),
      eventType: asStr(d.data.eventType),
      timestamp: asStr(d.data.timestamp),
      previousEventHash: asStr(d.data.previousEventHash),
      verificationLevel: asStr(d.data.verificationLevel),
    }));

    if (proj.passportId && backingPassportsById[proj.passportId] && !privateEventsByPassportId[proj.passportId]) {
      const privEvRes = await scanPages(
        'privateEvents',
        proj.passportId,
        options.fetchPage,
        pageSize,
        maxPages,
      );
      privEventTelemetries.push(privEvRes.telemetry);
      privateEventsByPassportId[proj.passportId] = privEvRes.docs.map((d) => ({
        id: d.id,
        passportId: asStr(d.data.passportId),
        eventHash: asStr(d.data.eventHash),
        eventType: asStr(d.data.eventType),
        timestamp: asStr(d.data.timestamp),
        previousEventHash: asStr(d.data.previousEventHash),
        verificationLevel: asStr(d.data.verificationLevel),
      }));
    }

    if (options.recheckUpdatedAt) {
      const rechecked = await options.recheckUpdatedAt(proj.passportNumber).catch(() => null);
      if (rechecked !== null && proj.updatedAt !== undefined && rechecked !== proj.updatedAt) {
        concurrentChanges.push(proj.passportNumber);
      }
    }
  }

  const publicEventsTel = mergeTelemetry('publicEvents', pubEventTelemetries);
  const privateEventsTel = mergeTelemetry('privateEvents', privEventTelemetries);
  const allTels = [pubScan.telemetry, publicEventsTel, privPassportsScan.telemetry, privateEventsTel];

  const completed = allTels.every((t) => t.completed);
  const failedPages = allTels.reduce((s, t) => s + t.failedPages, 0);
  const skippedRecords = allTels.reduce((s, t) => s + t.skippedRecords, 0);
  const totalDocumentsScanned = allTels.reduce((s, t) => s + t.documentsScanned, 0);
  const totalPagesProcessed = allTels.reduce((s, t) => s + t.pagesProcessed, 0);
  const firstError = allTels.find((t) => t.error)?.error ?? null;

  const status: PassportTimelineInventoryScanResult['status'] = !completed
    ? 'INCOMPLETE'
    : totalDocumentsScanned === 0
      ? 'COMPLETE_EMPTY'
      : 'COMPLETE';

  const plan = planPublicTimelineMigration({
    publicPassports,
    publicEventsByNumber,
    backingPassportsById,
    privateEventsByPassportId,
    inventoryComplete: completed,
    inventoryError: firstError,
    concurrentChangePassportNumbers: concurrentChanges,
  });

  const baseResult = {
    schemaVersion: TIMELINE_INVENTORY_SCHEMA_VERSION,
    projectId,
    releaseRef,
    scope: 'publicPassports+events+backing' as const,
    scannedAt,
    completed,
    status,
    pageSize,
    totalDocumentsScanned,
    totalPagesProcessed,
    failedPages,
    skippedRecords,
    collections: {
      publicPassports: pubScan.telemetry,
      publicEvents: publicEventsTel,
      passports: privPassportsScan.telemetry,
      privateEvents: privateEventsTel,
    },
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
