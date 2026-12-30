import type { DigitalRebirthPassport, ResourceRecord } from './types';

export interface ExistingPassportLockRecord {
  id: string;
  resourceId: string;
  passportId: string;
  passportNumber?: string;
  ownerUid?: string;
  organisationId?: string | null;
}

export type BackingResourceReference = Pick<
  ResourceRecord,
  'id' | 'ownerUid' | 'organisationId'
>;

export type PassportLockQuarantineCategory =
  | 'MALFORMED_PASSPORT_RECORD'
  | 'MALFORMED_LOCK_RECORD'
  | 'DUPLICATE_PASSPORT_ID'
  | 'DUPLICATE_LOCK_ID'
  | 'MULTIPLE_LOCKS_FOR_RESOURCE'
  | 'PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS'
  | 'LOCK_PASSPORT_RESOURCE_MISMATCH'
  | 'PASSPORT_CLAIMED_BY_OTHER_RESOURCE_LOCK'
  | 'DUPLICATE_PASSPORTS_NO_LOCK'
  | 'DUPLICATE_PASSPORTS_WITH_EXISTING_LOCK'
  | 'LOCK_POINTS_TO_MISSING_PASSPORT'
  | 'LOCK_POINTS_TO_WRONG_PASSPORT'
  | 'MISSING_BACKING_RESOURCE'
  | 'OWNERSHIP_OR_ORG_MISMATCH'
  | 'INCOMPLETE_INVENTORY';

export interface PassportLockBackfillCandidate {
  resourceId: string;
  passportId: string;
  passportNumber: string;
  ownerUid: string;
  organisationId: string | null;
  createdByUid: string;
  createdAt: string;
}

export interface PassportLockConflictGroup {
  resourceId: string;
  hasExistingLock: boolean;
  existingLockPassportId: string | null;
  passports: Array<
    Pick<DigitalRebirthPassport, 'id' | 'passportNumber' | 'createdAt' | 'ownerUid' | 'organisationId'>
  >;
  recommendation: string;
}

export interface PassportLockQuarantineItem {
  category: PassportLockQuarantineCategory;
  resourceId: string | null;
  passportIds: string[];
  lockIds: string[];
  reason: string;
  recommendation: string;
}

export interface PassportLockInventorySummary {
  inventoryComplete: boolean;
  totalPassportsDiscovered: number;
  totalLocksDiscovered: number;
  uniqueResources: number;
  missingLocks: number;
  duplicatePassports: number;
  duplicatePassportIds: number;
  duplicateLocks: number;
  duplicateLockIds: number;
  multipleLocksPerResource: number;
  sharedPassportLocks: number;
  crossResourceMismatches: number;
  conflictingMappings: number;
  missingResources: number;
  malformedRecords: number;
  safeBackfillCandidates: number;
  quarantineCandidates: number;
}

export interface PlanPassportLockBackfillInput {
  passports: readonly DigitalRebirthPassport[];
  existingLocks: readonly ExistingPassportLockRecord[];
  resources?: readonly BackingResourceReference[];
  inventoryComplete?: boolean;
  inventoryError?: string | null;
}

export interface PassportLockBackfillPlan {
  inventoryComplete: boolean;
  eligibleForBackfill: boolean;
  alreadyLocked: string[];
  readyToBackfill: PassportLockBackfillCandidate[];
  duplicateConflicts: PassportLockConflictGroup[];
  quarantine: PassportLockQuarantineItem[];
  malformedRecords: PassportLockQuarantineItem[];
  summary: PassportLockInventorySummary;
}

export interface PassportLockInventoryReadinessInput {
  completed: boolean;
  failedPages: number;
  skippedRecords: number;
  error?: string | null;
  passports: readonly DigitalRebirthPassport[];
  existingLocks: readonly ExistingPassportLockRecord[];
  resources?: readonly BackingResourceReference[];
}

function isNonEmptyTrimmed(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function uniqueSorted(values: readonly string[]): string[] {
  return Array.from(new Set(values)).sort(compareStrings);
}

function formatDuplicateGroup(
  resourceId: string,
  group: readonly DigitalRebirthPassport[],
  hasExistingLock: boolean,
  existingLockPassportId: string | null,
): PassportLockConflictGroup {
  return {
    resourceId,
    hasExistingLock,
    existingLockPassportId,
    passports: [...group]
      .sort(
        (a, b) =>
          compareStrings(a.createdAt, b.createdAt) ||
          compareStrings(a.id, b.id) ||
          compareStrings(a.passportNumber, b.passportNumber),
      )
      .map((p) => ({
        id: p.id,
        passportNumber: p.passportNumber,
        createdAt: p.createdAt,
        ownerUid: p.ownerUid,
        organisationId: p.organisationId,
      })),
    recommendation: hasExistingLock
      ? `Quarantine resource ${resourceId}: existing lock references ${existingLockPassportId}, while ${group.length} passports exist. Never auto-select a winner; verify authoritative custody chain offline before retiring duplicate passports.`
      : `Quarantine resource ${resourceId}: ${group.length} passports share this resource with no lock. Never auto-select a winner; audit custody events and supersede duplicates manually.`,
  };
}

/**
 * Pure, read-only, deterministic planner for legacy `passports` -> `resourcePassportLocks/{resourceId}`
 * backfill readiness (`RT-MIG-1`, `DOM-P6`, `DOM-P7`, `DOM-P7b`). Fails closed on incomplete
 * inventories, duplicate IDs, multi-lock resources, multi-lock passport references, cross-resource
 * mismatches, malformed records, missing resources, and ownership/organisation mismatches.
 */
export function planPassportLockBackfill(
  input: PlanPassportLockBackfillInput,
): PassportLockBackfillPlan {
  if (input.inventoryComplete === false) {
    const quarantineItem: PassportLockQuarantineItem = {
      category: 'INCOMPLETE_INVENTORY',
      resourceId: null,
      passportIds: [],
      lockIds: [],
      reason:
        input.inventoryError?.trim() ||
        'Inventory scan did not complete cleanly; partial inventory cannot produce backfill candidates.',
      recommendation:
        'Re-run the paginated read-only inventory scanner until all collections report completed=true with zero failed/skipped pages.',
    };
    const resourceSet = new Set<string>();
    for (const p of input.passports) {
      if (isNonEmptyTrimmed(p.resourceId)) resourceSet.add(p.resourceId.trim());
    }
    for (const l of input.existingLocks) {
      if (isNonEmptyTrimmed(l.resourceId)) resourceSet.add(l.resourceId.trim());
    }
    return {
      inventoryComplete: false,
      eligibleForBackfill: false,
      alreadyLocked: [],
      readyToBackfill: [],
      duplicateConflicts: [],
      quarantine: [quarantineItem],
      malformedRecords: [],
      summary: {
        inventoryComplete: false,
        totalPassportsDiscovered: input.passports.length,
        totalLocksDiscovered: input.existingLocks.length,
        uniqueResources: resourceSet.size,
        missingLocks: 0,
        duplicatePassports: 0,
        duplicatePassportIds: 0,
        duplicateLocks: 0,
        duplicateLockIds: 0,
        multipleLocksPerResource: 0,
        sharedPassportLocks: 0,
        crossResourceMismatches: 0,
        conflictingMappings: 0,
        missingResources: 0,
        malformedRecords: 0,
        safeBackfillCandidates: 0,
        quarantineCandidates: 1,
      },
    };
  }

  const alreadyLocked: string[] = [];
  const readyToBackfill: PassportLockBackfillCandidate[] = [];
  const duplicateConflicts: PassportLockConflictGroup[] = [];
  const quarantine: PassportLockQuarantineItem[] = [];
  const malformedRecords: PassportLockQuarantineItem[] = [];

  const validPassportsByResource = new Map<string, DigitalRebirthPassport[]>();
  const passportsById = new Map<string, DigitalRebirthPassport[]>();

  for (const passport of input.passports) {
    const validId = isNonEmptyTrimmed(passport.id);
    const validRes = isNonEmptyTrimmed(passport.resourceId);
    const validNum = isNonEmptyTrimmed(passport.passportNumber);
    const validOwner = isNonEmptyTrimmed(passport.ownerUid);
    const validCreatedAt = isNonEmptyTrimmed(passport.createdAt);
    const validOrg =
      passport.organisationId === null || isNonEmptyTrimmed(passport.organisationId);

    if (!validId || !validRes || !validNum || !validOwner || !validCreatedAt || !validOrg) {
      const item: PassportLockQuarantineItem = {
        category: 'MALFORMED_PASSPORT_RECORD',
        resourceId: validRes ? passport.resourceId.trim() : null,
        passportIds: [validId ? passport.id.trim() : String(passport.id ?? '<missing-id>')],
        lockIds: [],
        reason: 'Passport record is missing or has empty/whitespace-only required identifiers.',
        recommendation: 'Inspect and repair/archive malformed passport record manually before backfill.',
      };
      malformedRecords.push(item);
      quarantine.push(item);
      continue;
    }

    const resId = passport.resourceId.trim();
    const pid = passport.id.trim();
    const pidList = passportsById.get(pid) ?? [];
    pidList.push(passport);
    passportsById.set(pid, pidList);

    const group = validPassportsByResource.get(resId) ?? [];
    group.push(passport);
    validPassportsByResource.set(resId, group);
  }

  const locksByResource = new Map<string, ExistingPassportLockRecord[]>();
  const locksById = new Map<string, ExistingPassportLockRecord[]>();
  const locksByPassportId = new Map<string, ExistingPassportLockRecord[]>();

  for (const lock of input.existingLocks) {
    const validLockId = isNonEmptyTrimmed(lock.id);
    const validRes = isNonEmptyTrimmed(lock.resourceId);
    const validPid = isNonEmptyTrimmed(lock.passportId);
    const idMatchesResource = validLockId && validRes && lock.id.trim() === lock.resourceId.trim();
    if (!validLockId || !validRes || !validPid || !idMatchesResource) {
      const item: PassportLockQuarantineItem = {
        category: 'MALFORMED_LOCK_RECORD',
        resourceId: validRes ? lock.resourceId.trim() : null,
        passportIds: validPid ? [lock.passportId.trim()] : [],
        lockIds: [validLockId ? lock.id.trim() : String(lock.id ?? '<missing-lock-id>')],
        reason:
          'Lock record has missing/whitespace identifiers or lock document ID does not match resourceId.',
        recommendation: 'Quarantine and replace malformed lock document manually.',
      };
      malformedRecords.push(item);
      quarantine.push(item);
      continue;
    }

    const lockId = lock.id.trim();
    const resId = lock.resourceId.trim();
    const pid = lock.passportId.trim();

    const byId = locksById.get(lockId) ?? [];
    byId.push(lock);
    locksById.set(lockId, byId);

    const byRes = locksByResource.get(resId) ?? [];
    byRes.push(lock);
    locksByResource.set(resId, byRes);

    const byPid = locksByPassportId.get(pid) ?? [];
    byPid.push(lock);
    locksByPassportId.set(pid, byPid);
  }

  const resourcesWithDuplicateIds = new Set<string>();
  let duplicatePassportIdsCount = 0;
  let duplicateLockIdsCount = 0;
  let duplicateLocksCount = 0;

  for (const [pid, dupes] of Array.from(passportsById.entries()).sort((a, b) =>
    compareStrings(a[0], b[0]),
  )) {
    if (dupes.length > 1) {
      duplicatePassportIdsCount += 1;
      const affectedResources = uniqueSorted(dupes.map((d) => d.resourceId.trim()));
      for (const resId of affectedResources) {
        resourcesWithDuplicateIds.add(resId);
      }
      quarantine.push({
        category: 'DUPLICATE_PASSPORT_ID',
        resourceId: affectedResources[0] ?? null,
        passportIds: [pid],
        lockIds: uniqueSorted((locksByPassportId.get(pid) ?? []).map((l) => l.id.trim())),
        reason: `Passport ID ${pid} appeared ${dupes.length} times across resources [${affectedResources.join(', ')}].`,
        recommendation: 'Deduplicate passport records manually; do not backfill any referenced resource automatically.',
      });
    }
  }

  for (const [lockId, dupes] of Array.from(locksById.entries()).sort((a, b) =>
    compareStrings(a[0], b[0]),
  )) {
    if (dupes.length > 1) {
      duplicateLockIdsCount += 1;
      duplicateLocksCount += dupes.length;
      const resId = dupes[0]!.resourceId.trim();
      resourcesWithDuplicateIds.add(resId);
      quarantine.push({
        category: 'DUPLICATE_LOCK_ID',
        resourceId: resId,
        passportIds: uniqueSorted(dupes.map((d) => d.passportId.trim())),
        lockIds: [lockId],
        reason: `Lock ID ${lockId} appeared ${dupes.length} times in inventory input.`,
        recommendation: `Inspect conflicting lock payloads for ${resId} and verify single canonical lock document.`,
      });
    }
  }

  // Detect any single passport referenced by multiple distinct locks (multi-resource lock collision)
  const resourcesWithSharedPassportLocks = new Set<string>();
  let sharedPassportLocksCount = 0;

  for (const [pid, pidLocks] of Array.from(locksByPassportId.entries()).sort((a, b) =>
    compareStrings(a[0], b[0]),
  )) {
    if (pidLocks.length > 1) {
      sharedPassportLocksCount += 1;
      // Count distinct non-duplicate-ID lock references to avoid double-counting duplicateLockIdsCount docs
      const uniqueLockDocsForPid = new Set(pidLocks.map((l) => l.id.trim())).size;
      if (uniqueLockDocsForPid > 1) {
        duplicateLocksCount += uniqueLockDocsForPid;
      }
      const affectedResources = uniqueSorted(pidLocks.map((l) => l.resourceId.trim()));
      for (const resId of affectedResources) {
        resourcesWithSharedPassportLocks.add(resId);
      }
      quarantine.push({
        category: 'PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS',
        resourceId: affectedResources[0] ?? null,
        passportIds: [pid],
        lockIds: uniqueSorted(pidLocks.map((l) => l.id.trim())),
        reason: `Passport ${pid} is referenced by ${pidLocks.length} lock records across resources [${affectedResources.join(', ')}].`,
        recommendation:
          'Never auto-select a winning lock when a single passport is locked by multiple records; audit custody history and remove invalid locks before Stage D.',
      });
    }
  }

  // Track resources whose valid passport is already referenced by a conflicting cross-resource lock so we never queue a duplicate lock backfill for it
  const crossResourceClaimsByTarget = new Map<
    string,
    Array<{ sourceResourceId: string; lockId: string; passportId: string }>
  >();
  for (const [lockResId, resLocks] of locksByResource.entries()) {
    for (const lock of resLocks) {
      const targetPassports = passportsById.get(lock.passportId.trim()) ?? [];
      for (const targetPassport of targetPassports) {
        const passportResId = targetPassport.resourceId.trim();
        if (passportResId && passportResId !== lockResId) {
          const claims = crossResourceClaimsByTarget.get(passportResId) ?? [];
          claims.push({
            sourceResourceId: lockResId,
            lockId: lock.id.trim(),
            passportId: lock.passportId.trim(),
          });
          crossResourceClaimsByTarget.set(passportResId, claims);
        }
      }
    }
  }

  let resourcesById: Map<string, BackingResourceReference> | null = null;
  if (input.resources !== undefined) {
    resourcesById = new Map<string, BackingResourceReference>();
    for (const r of input.resources) {
      if (isNonEmptyTrimmed(r.id) && isNonEmptyTrimmed(r.ownerUid)) {
        resourcesById.set(r.id.trim(), r);
      }
    }
  }

  const allResourceIds = Array.from(
    new Set([...validPassportsByResource.keys(), ...locksByResource.keys()]),
  ).sort(compareStrings);

  for (const resourceId of allResourceIds) {
    if (
      resourcesWithDuplicateIds.has(resourceId) ||
      resourcesWithSharedPassportLocks.has(resourceId)
    ) {
      // Already quarantined deterministically above; check duplicate passports too for reporting
      const group = validPassportsByResource.get(resourceId) ?? [];
      const locks = locksByResource.get(resourceId) ?? [];
      if (group.length > 1) {
        duplicateConflicts.push(
          formatDuplicateGroup(
            resourceId,
            group,
            locks.length > 0,
            locks.length === 1 ? locks[0]!.passportId.trim() : null,
          ),
        );
      }
      continue;
    }

    const group = validPassportsByResource.get(resourceId) ?? [];
    const locks = [...(locksByResource.get(resourceId) ?? [])].sort(
      (a, b) => compareStrings(a.id, b.id) || compareStrings(a.passportId, b.passportId),
    );

    if (locks.length > 1) {
      duplicateLocksCount += locks.length;
      const passportIds = uniqueSorted([
        ...group.map((p) => p.id.trim()),
        ...locks.map((l) => l.passportId.trim()),
      ]);
      const lockIds = uniqueSorted(locks.map((l) => l.id.trim()));
      if (group.length > 1) {
        duplicateConflicts.push(formatDuplicateGroup(resourceId, group, true, null));
      }
      quarantine.push({
        category: 'MULTIPLE_LOCKS_FOR_RESOURCE',
        resourceId,
        passportIds,
        lockIds,
        reason: `Resource ${resourceId} has ${locks.length} lock records pointing to [${uniqueSorted(locks.map((l) => l.passportId.trim())).join(', ')}].`,
        recommendation: `Never inspect only locks[0]; quarantine all ${locks.length} lock entries for resource ${resourceId} and reconcile offline before Stage D.`,
      });
      continue;
    }

    const existingLock = locks[0] ?? null;

    if (group.length > 1) {
      const conflictGroup = formatDuplicateGroup(
        resourceId,
        group,
        Boolean(existingLock),
        existingLock ? existingLock.passportId.trim() : null,
      );
      duplicateConflicts.push(conflictGroup);
      quarantine.push({
        category: existingLock
          ? 'DUPLICATE_PASSPORTS_WITH_EXISTING_LOCK'
          : 'DUPLICATE_PASSPORTS_NO_LOCK',
        resourceId,
        passportIds: conflictGroup.passports.map((p) => p.id),
        lockIds: locks.map((l) => l.id),
        reason: conflictGroup.recommendation,
        recommendation: conflictGroup.recommendation,
      });
      continue;
    }

    if (group.length === 0 && existingLock) {
      const targetPid = existingLock.passportId.trim();
      const targetPassports = passportsById.get(targetPid) ?? [];
      if (targetPassports.length > 0 && targetPassports[0]!.resourceId.trim() !== resourceId) {
        quarantine.push({
          category: 'LOCK_PASSPORT_RESOURCE_MISMATCH',
          resourceId,
          passportIds: [targetPid],
          lockIds: [existingLock.id.trim()],
          reason: `Lock ${existingLock.id} on resource ${resourceId} points to passport ${targetPid}, which actually belongs to resource ${targetPassports[0]!.resourceId.trim()}.`,
          recommendation: `Reconcile cross-resource lock/passport mismatch between ${resourceId} and ${targetPassports[0]!.resourceId.trim()} before Stage D.`,
        });
      } else {
        quarantine.push({
          category: 'LOCK_POINTS_TO_MISSING_PASSPORT',
          resourceId,
          passportIds: [targetPid],
          lockIds: [existingLock.id.trim()],
          reason: `Existing lock ${existingLock.id} references passport ${targetPid}, which was not found for resource ${resourceId}.`,
          recommendation: `Inspect lock ${existingLock.id} and missing passport ${targetPid} before Stage D strict Rules.`,
        });
      }
      continue;
    }

    const passport = group[0];
    if (!passport) continue;

    if (existingLock) {
      const lockPassportId = existingLock.passportId.trim();
      if (lockPassportId !== passport.id.trim()) {
        const lockTargetPassports = passportsById.get(lockPassportId) ?? [];
        if (
          lockTargetPassports.length > 0 &&
          lockTargetPassports[0]!.resourceId.trim() !== resourceId
        ) {
          quarantine.push({
            category: 'LOCK_PASSPORT_RESOURCE_MISMATCH',
            resourceId,
            passportIds: uniqueSorted([passport.id.trim(), lockPassportId]),
            lockIds: [existingLock.id.trim()],
            reason: `Lock ${existingLock.id} on resource ${resourceId} references passport ${lockPassportId} (owned by resource ${lockTargetPassports[0]!.resourceId.trim()}) instead of resource's sole passport ${passport.id.trim()}.`,
            recommendation: `Reconcile lock ${existingLock.id} cross-resource mismatch before Stage D.`,
          });
        } else {
          quarantine.push({
            category: 'LOCK_POINTS_TO_WRONG_PASSPORT',
            resourceId,
            passportIds: uniqueSorted([passport.id.trim(), lockPassportId]),
            lockIds: [existingLock.id.trim()],
            reason: `Existing lock points to passport ${lockPassportId}, whereas the resource's sole passport is ${passport.id}.`,
            recommendation: `Quarantine resource ${resourceId} and reconcile lock ${existingLock.id} with authoritative passport ${passport.id}.`,
          });
        }
        continue;
      }

      const backing = resourcesById?.get(resourceId);
      if (resourcesById && !backing) {
        quarantine.push({
          category: 'MISSING_BACKING_RESOURCE',
          resourceId,
          passportIds: [passport.id.trim()],
          lockIds: [existingLock.id.trim()],
          reason: `Locked passport ${passport.id} references missing backing resource ${resourceId}.`,
          recommendation: `Investigate orphaned resource ${resourceId} before Stage D contract enforcement.`,
        });
        continue;
      }

      if (
        (backing &&
          (backing.ownerUid !== passport.ownerUid ||
            (backing.organisationId ?? null) !== (passport.organisationId ?? null))) ||
        (existingLock.ownerUid !== undefined && existingLock.ownerUid !== passport.ownerUid) ||
        (existingLock.organisationId !== undefined &&
          (existingLock.organisationId ?? null) !== (passport.organisationId ?? null))
      ) {
        quarantine.push({
          category: 'OWNERSHIP_OR_ORG_MISMATCH',
          resourceId,
          passportIds: [passport.id.trim()],
          lockIds: [existingLock.id.trim()],
          reason: `Owner or organisation reference mismatch across resource ${resourceId}, passport ${passport.id}, and/or lock ${existingLock.id}.`,
          recommendation: `Reconcile ownerUid/organisationId across resource, passport, and lock before Stage D.`,
        });
        continue;
      }

      alreadyLocked.push(resourceId);
      continue;
    }

    // No lock yet, exactly 1 valid passport
    const crossClaims = crossResourceClaimsByTarget.get(resourceId);
    if (crossClaims && crossClaims.length > 0) {
      const sortedClaims = [...crossClaims].sort(
        (a, b) =>
          compareStrings(a.sourceResourceId, b.sourceResourceId) ||
          compareStrings(a.lockId, b.lockId) ||
          compareStrings(a.passportId, b.passportId),
      );
      const claimSources = uniqueSorted(sortedClaims.map((c) => c.sourceResourceId));
      const claimLockIds = uniqueSorted(sortedClaims.map((c) => c.lockId));
      const claimPassportIds = uniqueSorted([
        passport.id.trim(),
        ...sortedClaims.map((c) => c.passportId),
      ]);
      quarantine.push({
        category: 'PASSPORT_CLAIMED_BY_OTHER_RESOURCE_LOCK',
        resourceId,
        passportIds: claimPassportIds,
        lockIds: claimLockIds,
        reason: `Passport ${passport.id.trim()} on resource ${resourceId} is claimed by conflicting lock(s) [${claimLockIds.join(', ')}] on other resource(s) [${claimSources.join(', ')}].`,
        recommendation: `Reconcile the cross-resource lock mismatch between [${claimSources.join(', ')}] and target resource ${resourceId} offline before backfilling either resource.`,
      });
      continue;
    }

    if (resourcesById) {
      const backing = resourcesById.get(resourceId);
      if (!backing) {
        quarantine.push({
          category: 'MISSING_BACKING_RESOURCE',
          resourceId,
          passportIds: [passport.id.trim()],
          lockIds: [],
          reason: `Passport ${passport.id} references missing backing resource ${resourceId}.`,
          recommendation: `Verify whether resource ${resourceId} was deleted or belongs to another record before locking.`,
        });
        continue;
      }
      if (
        backing.ownerUid !== passport.ownerUid ||
        (backing.organisationId ?? null) !== (passport.organisationId ?? null)
      ) {
        quarantine.push({
          category: 'OWNERSHIP_OR_ORG_MISMATCH',
          resourceId,
          passportIds: [passport.id.trim()],
          lockIds: [],
          reason: `Passport ${passport.id} owner/organisation differs from backing resource ${resourceId}.`,
          recommendation: `Align ownerUid/organisationId before writing lock for ${resourceId}.`,
        });
        continue;
      }
    }

    readyToBackfill.push({
      resourceId,
      passportId: passport.id.trim(),
      passportNumber: passport.passportNumber.trim(),
      ownerUid: passport.ownerUid.trim(),
      organisationId: passport.organisationId ? passport.organisationId.trim() : null,
      createdByUid: passport.ownerUid.trim(),
      createdAt: passport.createdAt.trim(),
    });
  }

  alreadyLocked.sort(compareStrings);
  readyToBackfill.sort(
    (a, b) => compareStrings(a.resourceId, b.resourceId) || compareStrings(a.passportId, b.passportId),
  );
  duplicateConflicts.sort((a, b) => compareStrings(a.resourceId, b.resourceId));
  quarantine.sort(
    (a, b) =>
      compareStrings(a.category, b.category) ||
      compareStrings(a.resourceId ?? '', b.resourceId ?? '') ||
      compareStrings(a.passportIds.join(','), b.passportIds.join(',')) ||
      compareStrings(a.lockIds.join(','), b.lockIds.join(',')),
  );
  malformedRecords.sort(
    (a, b) =>
      compareStrings(a.category, b.category) ||
      compareStrings(a.resourceId ?? '', b.resourceId ?? '') ||
      compareStrings(a.passportIds.join(','), b.passportIds.join(',')) ||
      compareStrings(a.lockIds.join(','), b.lockIds.join(',')),
  );

  const missingResourcesCount = quarantine.filter(
    (q) => q.category === 'MISSING_BACKING_RESOURCE',
  ).length;
  const multipleLocksPerResourceCount = quarantine.filter(
    (q) => q.category === 'MULTIPLE_LOCKS_FOR_RESOURCE',
  ).length;
  const crossResourceMismatchesCount = quarantine.filter(
    (q) => q.category === 'LOCK_PASSPORT_RESOURCE_MISMATCH',
  ).length;
  const conflictCategories = new Set<PassportLockQuarantineCategory>([
    'DUPLICATE_LOCK_ID',
    'DUPLICATE_PASSPORT_ID',
    'MULTIPLE_LOCKS_FOR_RESOURCE',
    'PASSPORT_REFERENCED_BY_MULTIPLE_LOCKS',
    'LOCK_PASSPORT_RESOURCE_MISMATCH',
    'PASSPORT_CLAIMED_BY_OTHER_RESOURCE_LOCK',
    'LOCK_POINTS_TO_MISSING_PASSPORT',
    'LOCK_POINTS_TO_WRONG_PASSPORT',
    'OWNERSHIP_OR_ORG_MISMATCH',
  ]);
  const conflictingMappingsCount = quarantine.filter((q) =>
    conflictCategories.has(q.category),
  ).length;

  return {
    inventoryComplete: true,
    eligibleForBackfill: true,
    alreadyLocked,
    readyToBackfill,
    duplicateConflicts,
    quarantine,
    malformedRecords,
    summary: {
      inventoryComplete: true,
      totalPassportsDiscovered: input.passports.length,
      totalLocksDiscovered: input.existingLocks.length,
      uniqueResources: allResourceIds.length,
      missingLocks: readyToBackfill.length,
      duplicatePassports: duplicateConflicts.length,
      duplicatePassportIds: duplicatePassportIdsCount,
      duplicateLocks: duplicateLocksCount,
      duplicateLockIds: duplicateLockIdsCount,
      multipleLocksPerResource: multipleLocksPerResourceCount,
      sharedPassportLocks: sharedPassportLocksCount,
      crossResourceMismatches: crossResourceMismatchesCount,
      conflictingMappings: conflictingMappingsCount,
      missingResources: missingResourcesCount,
      malformedRecords: malformedRecords.length,
      safeBackfillCandidates: readyToBackfill.length,
      quarantineCandidates: quarantine.length,
    },
  };
}

/**
 * Wraps `planPassportLockBackfill()` with strict inventory-completeness verification so
 * a partial, failed, or skipped paginated scan can NEVER produce ready-to-backfill records.
 */
export function planPassportLockBackfillFromInventory(
  inventory: PassportLockInventoryReadinessInput,
): PassportLockBackfillPlan {
  const isComplete =
    inventory.completed === true &&
    inventory.failedPages === 0 &&
    inventory.skippedRecords === 0 &&
    !inventory.error;

  return planPassportLockBackfill({
    passports: inventory.passports,
    existingLocks: inventory.existingLocks,
    resources: inventory.resources,
    inventoryComplete: isComplete,
    inventoryError:
      inventory.error ??
      (!isComplete
        ? `Inventory incomplete: completed=${String(inventory.completed)}, failedPages=${inventory.failedPages}, skippedRecords=${inventory.skippedRecords}.`
        : null),
  });
}
