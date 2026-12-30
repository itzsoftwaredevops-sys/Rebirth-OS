import type { DigitalRebirthPassport } from './types';

export const MAX_PUBLIC_EVENT_IDS = 100;

export interface PublicPassportProjectionRecord {
  passportNumber: string;
  passportId: string;
  publicEventIds?: unknown;
  updatedAt?: string;
}

export interface PublicEventMirrorRecord {
  id: string;
  eventHash: string;
  eventType: string;
  timestamp: string;
  previousEventHash: string;
  verificationLevel: string;
}

export interface PrivateCustodyEventRef {
  id: string;
  passportId: string;
  eventHash: string;
  eventType: string;
  timestamp: string;
  previousEventHash: string;
  verificationLevel: string;
}

export type TimelineQuarantineCategory =
  | 'INCOMPLETE_INVENTORY'
  | 'MISSING_BACKING_PASSPORT'
  | 'PRIVATE_PASSPORT_WITH_PUBLIC_PROJECTION'
  | 'MALFORMED_PUBLIC_EVENT_IDS'
  | 'DUPLICATE_PUBLIC_EVENT_IDS'
  | 'OVERSIZED_PUBLIC_TIMELINE'
  | 'ORPHANED_PUBLIC_EVENT'
  | 'MISSING_PUBLIC_EVENT_FOR_INDEX'
  | 'PUBLIC_PRIVATE_EVENT_MISMATCH'
  | 'CONCURRENT_CHANGE_DETECTED';

export interface TimelineBackfillCandidate {
  passportNumber: string;
  passportId: string;
  proposedPublicEventIds: string[];
  reason: string;
}

export interface TimelineQuarantineItem {
  category: TimelineQuarantineCategory;
  passportNumber: string | null;
  passportId: string | null;
  eventIds: string[];
  reason: string;
  recommendation: string;
}

export interface TimelineInventorySummary {
  inventoryComplete: boolean;
  totalPublicPassports: number;
  indexedClean: number;
  missingPublicEventIds: number;
  orphanedPublicEvents: number;
  indexMismatches: number;
  hashOrFieldMismatches: number;
  duplicateIds: number;
  oversizedTimelines: number;
  concurrentChanges: number;
  safeBackfillCandidates: number;
  quarantineCandidates: number;
}

export interface TimelineMigrationPlan {
  inventoryComplete: boolean;
  eligibleForBackfill: boolean;
  readyToBackfill: TimelineBackfillCandidate[];
  quarantine: TimelineQuarantineItem[];
  summary: TimelineInventorySummary;
}

export interface PlanPublicTimelineMigrationInput {
  publicPassports: readonly PublicPassportProjectionRecord[];
  publicEventsByNumber: Readonly<Record<string, readonly PublicEventMirrorRecord[]>>;
  backingPassportsById: Readonly<Record<string, Pick<DigitalRebirthPassport, 'id' | 'passportNumber' | 'publicVisibility' | 'currentStatus' | 'updatedAt'>>>;
  privateEventsByPassportId: Readonly<Record<string, readonly PrivateCustodyEventRef[]>>;
  inventoryComplete: boolean;
  inventoryError?: string | null;
  concurrentChangePassportNumbers?: readonly string[];
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function uniqueSorted(values: readonly string[]): string[] {
  return Array.from(new Set(values)).sort(compareStrings);
}

/**
 * Pure, read-only, deterministic planner for Stage C `publicPassports.publicEventIds`
 * inventory & reconciliation (`AUD-3B13-2`). Never publishes private-only events that
 * are absent from `publicPassports/{num}/events`; fails closed on incomplete pages,
 * concurrent updates, orphaned mirrors, hash/field mismatches, duplicates, or oversize timelines.
 */
export function planPublicTimelineMigration(
  input: PlanPublicTimelineMigrationInput,
): TimelineMigrationPlan {
  if (!input.inventoryComplete) {
    return {
      inventoryComplete: false,
      eligibleForBackfill: false,
      readyToBackfill: [],
      quarantine: [
        {
          category: 'INCOMPLETE_INVENTORY',
          passportNumber: null,
          passportId: null,
          eventIds: [],
          reason:
            input.inventoryError?.trim() ||
            'Public timeline inventory scan did not complete cleanly.',
          recommendation:
            'Re-run the paginated read-only timeline inventory scanner until every collection and subcollection finishes with zero failed or skipped pages.',
        },
      ],
      summary: {
        inventoryComplete: false,
        totalPublicPassports: input.publicPassports.length,
        indexedClean: 0,
        missingPublicEventIds: 0,
        orphanedPublicEvents: 0,
        indexMismatches: 0,
        hashOrFieldMismatches: 0,
        duplicateIds: 0,
        oversizedTimelines: 0,
        concurrentChanges: 0,
        safeBackfillCandidates: 0,
        quarantineCandidates: 1,
      },
    };
  }

  const concurrentSet = new Set(input.concurrentChangePassportNumbers ?? []);
  const readyToBackfill: TimelineBackfillCandidate[] = [];
  const quarantine: TimelineQuarantineItem[] = [];

  let indexedClean = 0;
  let missingPublicEventIds = 0;
  let orphanedPublicEvents = 0;
  let indexMismatches = 0;
  let hashOrFieldMismatches = 0;
  let duplicateIds = 0;
  let oversizedTimelines = 0;
  let concurrentChanges = 0;

  const sortedProjections = [...input.publicPassports].sort((a, b) =>
    compareStrings(a.passportNumber, b.passportNumber),
  );

  for (const proj of sortedProjections) {
    const num = proj.passportNumber;
    const pid = proj.passportId;
    const pubEvents = [...(input.publicEventsByNumber[num] ?? [])].sort(
      (a, b) => compareStrings(a.timestamp, b.timestamp) || compareStrings(a.id, b.id),
    );
    const backing = input.backingPassportsById[pid];
    const privEvents = input.privateEventsByPassportId[pid] ?? [];
    const privById = new Map(privEvents.map((ev) => [ev.id, ev]));

    if (concurrentSet.has(num)) {
      concurrentChanges += 1;
      quarantine.push({
        category: 'CONCURRENT_CHANGE_DETECTED',
        passportNumber: num,
        passportId: pid,
        eventIds: [],
        reason: `Public passport ${num} changed concurrently during inventory scanning.`,
        recommendation: 'Re-run a fresh read-only timeline scan after concurrent writes settle.',
      });
      continue;
    }

    if (!backing) {
      quarantine.push({
        category: 'MISSING_BACKING_PASSPORT',
        passportNumber: num,
        passportId: pid,
        eventIds: uniqueSorted(pubEvents.map((e) => e.id)),
        reason: `Public projection ${num} references missing backing passport ${pid}.`,
        recommendation: 'Quarantine and have an administrator remove orphaned projection under approved Stage C migration.',
      });
      continue;
    }

    if (backing.publicVisibility !== 'PUBLIC' || backing.passportNumber !== num) {
      quarantine.push({
        category: 'PRIVATE_PASSPORT_WITH_PUBLIC_PROJECTION',
        passportNumber: num,
        passportId: pid,
        eventIds: uniqueSorted(pubEvents.map((e) => e.id)),
        reason: `Public projection ${num} conflicts with backing passport visibility (${backing.publicVisibility}) or number (${backing.passportNumber}).`,
        recommendation: 'Run admin cleanup to remove stale public projection before Stage D.',
      });
      continue;
    }

    // Check every existing public event mirror against backing private events
    let hasOrphanOrMismatch = false;
    const backedPublicEventIds: string[] = [];
    for (const pubEv of pubEvents) {
      const privEv = privById.get(pubEv.id);
      if (!privEv || privEv.passportId !== pid) {
        orphanedPublicEvents += 1;
        hasOrphanOrMismatch = true;
        quarantine.push({
          category: 'ORPHANED_PUBLIC_EVENT',
          passportNumber: num,
          passportId: pid,
          eventIds: [pubEv.id],
          reason: `Public event ${pubEv.id} under ${num} has no matching backing private event on passport ${pid}.`,
          recommendation: 'Quarantine orphaned public mirror event; do not add to publicEventIds.',
        });
        continue;
      }
      if (
        privEv.eventHash !== pubEv.eventHash ||
        privEv.eventType !== pubEv.eventType ||
        privEv.timestamp !== pubEv.timestamp ||
        privEv.previousEventHash !== pubEv.previousEventHash ||
        privEv.verificationLevel !== pubEv.verificationLevel
      ) {
        hashOrFieldMismatches += 1;
        hasOrphanOrMismatch = true;
        quarantine.push({
          category: 'PUBLIC_PRIVATE_EVENT_MISMATCH',
          passportNumber: num,
          passportId: pid,
          eventIds: [pubEv.id],
          reason: `Public event ${pubEv.id} under ${num} diverges from backing private event ${privEv.id}.`,
          recommendation: 'Audit and reconcile mismatch manually before Stage D cutover.',
        });
        continue;
      }
      backedPublicEventIds.push(pubEv.id);
    }

    if (backedPublicEventIds.length > MAX_PUBLIC_EVENT_IDS) {
      oversizedTimelines += 1;
      quarantine.push({
        category: 'OVERSIZED_PUBLIC_TIMELINE',
        passportNumber: num,
        passportId: pid,
        eventIds: backedPublicEventIds.slice(0, 10),
        reason: `Public passport ${num} has ${backedPublicEventIds.length} backed public events, exceeding the ${MAX_PUBLIC_EVENT_IDS}-event bound.`,
        recommendation: 'Keep Stage D blocked for this record until paginated/archival migration is approved.',
      });
      continue;
    }

    const hasIndexField = Object.prototype.hasOwnProperty.call(proj, 'publicEventIds') && proj.publicEventIds !== undefined;
    if (!hasIndexField) {
      missingPublicEventIds += 1;
      if (!hasOrphanOrMismatch) {
        readyToBackfill.push({
          passportNumber: num,
          passportId: pid,
          proposedPublicEventIds: backedPublicEventIds,
          reason: `Legacy public projection lacks publicEventIds; ${backedPublicEventIds.length} backed public event(s) verified.`,
        });
      }
      continue;
    }

    if (!Array.isArray(proj.publicEventIds)) {
      quarantine.push({
        category: 'MALFORMED_PUBLIC_EVENT_IDS',
        passportNumber: num,
        passportId: pid,
        eventIds: [],
        reason: `Public passport ${num} has non-array publicEventIds.`,
        recommendation: 'Repair malformed publicEventIds field before Stage D cutover.',
      });
      continue;
    }

    const rawIds = proj.publicEventIds;
    const validStringIds = rawIds.filter(
      (id): id is string => typeof id === 'string' && id.trim().length > 0 && id === id.trim(),
    );
    if (validStringIds.length !== rawIds.length) {
      quarantine.push({
        category: 'MALFORMED_PUBLIC_EVENT_IDS',
        passportNumber: num,
        passportId: pid,
        eventIds: validStringIds,
        reason: `Public passport ${num} publicEventIds contains empty, untrimmed, or non-string entries.`,
        recommendation: 'Clean malformed IDs before Stage D cutover.',
      });
      continue;
    }

    if (rawIds.length > MAX_PUBLIC_EVENT_IDS) {
      oversizedTimelines += 1;
      quarantine.push({
        category: 'OVERSIZED_PUBLIC_TIMELINE',
        passportNumber: num,
        passportId: pid,
        eventIds: validStringIds.slice(0, 10),
        reason: `Public passport ${num} publicEventIds length ${rawIds.length} exceeds ${MAX_PUBLIC_EVENT_IDS}.`,
        recommendation: 'Archive or migrate oversized index before Stage D cutover.',
      });
      continue;
    }

    const uniqueIds = Array.from(new Set(validStringIds));
    if (uniqueIds.length !== validStringIds.length) {
      duplicateIds += 1;
      quarantine.push({
        category: 'DUPLICATE_PUBLIC_EVENT_IDS',
        passportNumber: num,
        passportId: pid,
        eventIds: uniqueIds,
        reason: `Public passport ${num} publicEventIds contains duplicate entries.`,
        recommendation: 'Deduplicate publicEventIds via approved admin transaction.',
      });
      continue;
    }

    const indexedSet = new Set(uniqueIds);
    const actualSet = new Set(backedPublicEventIds);
    const missingFromIndex = backedPublicEventIds.filter((id) => !indexedSet.has(id));
    const missingFromMirror = uniqueIds.filter((id) => !actualSet.has(id));
    if (missingFromIndex.length > 0 || missingFromMirror.length > 0) {
      indexMismatches += 1;
      quarantine.push({
        category: 'MISSING_PUBLIC_EVENT_FOR_INDEX',
        passportNumber: num,
        passportId: pid,
        eventIds: uniqueSorted([...missingFromIndex, ...missingFromMirror]),
        reason: `Public passport ${num} publicEventIds disagrees with verified public events (unindexed=[${missingFromIndex.join(', ')}], missingMirror=[${missingFromMirror.join(', ')}]).`,
        recommendation: 'Reconcile publicEventIds against verified public event mirrors offline.',
      });
      continue;
    }

    if (!hasOrphanOrMismatch) {
      indexedClean += 1;
    }
  }

  readyToBackfill.sort((a, b) => compareStrings(a.passportNumber, b.passportNumber));
  quarantine.sort(
    (a, b) =>
      compareStrings(a.category, b.category) ||
      compareStrings(a.passportNumber ?? '', b.passportNumber ?? '') ||
      compareStrings(a.eventIds.join(','), b.eventIds.join(',')),
  );

  return {
    inventoryComplete: true,
    eligibleForBackfill: true,
    readyToBackfill,
    quarantine,
    summary: {
      inventoryComplete: true,
      totalPublicPassports: sortedProjections.length,
      indexedClean,
      missingPublicEventIds,
      orphanedPublicEvents,
      indexMismatches,
      hashOrFieldMismatches,
      duplicateIds,
      oversizedTimelines,
      concurrentChanges,
      safeBackfillCandidates: readyToBackfill.length,
      quarantineCandidates: quarantine.length,
    },
  };
}
