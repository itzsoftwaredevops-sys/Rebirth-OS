import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const EXPECTED_PROJECT_ID = 'rebirth-os';
export const EXPECTED_LIVE_BASELINE_SHORT = '2feb021';
export const EXPECTED_LIVE_BASELINE_FULL = '2feb021b41c02c3e832112eb8378da95ab65c7e8';
export const STAGE_A_RULES_REL = 'docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand';
export const STAGE_D_RULES_REL = 'firebase/firestore.rules';
export const RULES_STAGE_MANIFEST_REL = 'scripts/rules-stage-manifest.json';
export const LOCK_INVENTORY_SCHEMA_VERSION = 'stage-c-inventory-v2';
export const TIMELINE_INVENTORY_SCHEMA_VERSION = 'stage-c-timeline-inventory-v1';
export const MAX_INVENTORY_AGE_HOURS = 168; // 7 days freshness window

export const DEPLOYMENT_STAGE_ORDER = [
  'STAGE_A_RULES',
  'STAGE_B_HOSTING',
  'STAGE_C_READ_ONLY_INVENTORY',
  'STAGE_C_AUTHORISED_BACKFILL',
  'STAGE_D_STRICT_RULES',
  'ROLLBACK_TO_STAGE_A',
  'ROLLBACK_HOSTING',
];

export const DEPLOYMENT_STAGES = {
  STAGE_A_RULES: {
    id: 'STAGE_A_RULES',
    expectedRulesFile: STAGE_A_RULES_REL,
    expectedHostingSource: null,
    requiredPrecedingStages: [],
    requiredBaseline: EXPECTED_LIVE_BASELINE_FULL,
    requiresOperatorApproval: true,
    mutatesProduction: true,
    deployCommand:
      'npx firebase deploy --config <generated-stageA.firebase.json> --only firestore:rules --project rebirth-os',
    rollbackProcedure:
      'Re-deploy Rules from commit 2feb021 if Stage A fails before Stage B begins (no client schema change occurred).',
  },
  STAGE_B_HOSTING: {
    id: 'STAGE_B_HOSTING',
    expectedRulesFile: null,
    expectedHostingSource: 'dist',
    requiredPrecedingStages: ['STAGE_A_RULES'],
    requiredBaseline: EXPECTED_LIVE_BASELINE_FULL,
    requiresOperatorApproval: true,
    mutatesProduction: true,
    deployCommand: 'npx firebase deploy --only hosting --project rebirth-os',
    rollbackProcedure:
      'Confirm Stage A Expand Rules remain active, then roll back Firebase Hosting via Firebase Console Release History to 2feb021.',
  },
  STAGE_C_READ_ONLY_INVENTORY: {
    id: 'STAGE_C_READ_ONLY_INVENTORY',
    expectedRulesFile: null,
    expectedHostingSource: null,
    requiredPrecedingStages: ['STAGE_A_RULES', 'STAGE_B_HOSTING'],
    requiredBaseline: EXPECTED_LIVE_BASELINE_FULL,
    requiresOperatorApproval: true,
    mutatesProduction: false,
    deployCommand: 'Operator read-only Stage C scan (bounded paginated queries only)',
    rollbackProcedure: 'Read-only inspection; zero production mutations performed.',
  },
  STAGE_C_AUTHORISED_BACKFILL: {
    id: 'STAGE_C_AUTHORISED_BACKFILL',
    expectedRulesFile: null,
    expectedHostingSource: null,
    requiredPrecedingStages: ['STAGE_A_RULES', 'STAGE_B_HOSTING', 'STAGE_C_READ_ONLY_INVENTORY'],
    requiredBaseline: EXPECTED_LIVE_BASELINE_FULL,
    requiresOperatorApproval: true,
    mutatesProduction: true,
    deployCommand: 'Operator-authorised Stage C idempotent lock backfill for safe candidates only',
    rollbackProcedure:
      'Stage A Expand Rules remain active; backfill writes only create resourcePassportLocks docs without altering existing passports.',
  },
  STAGE_D_STRICT_RULES: {
    id: 'STAGE_D_STRICT_RULES',
    expectedRulesFile: STAGE_D_RULES_REL,
    expectedHostingSource: null,
    requiredPrecedingStages: ['STAGE_A_RULES', 'STAGE_B_HOSTING', 'STAGE_C_READ_ONLY_INVENTORY'],
    requiredBaseline: EXPECTED_LIVE_BASELINE_FULL,
    requiresOperatorApproval: true,
    mutatesProduction: true,
    deployCommand:
      'npx firebase deploy --config <generated-stageD.firebase.json> --only firestore:rules --project rebirth-os',
    rollbackProcedure:
      'Immediately execute ROLLBACK_TO_STAGE_A before any Hosting rollback so active/rolled-back clients retain expand compatibility.',
  },
  ROLLBACK_TO_STAGE_A: {
    id: 'ROLLBACK_TO_STAGE_A',
    expectedRulesFile: STAGE_A_RULES_REL,
    expectedHostingSource: null,
    requiredPrecedingStages: [],
    requiredBaseline: EXPECTED_LIVE_BASELINE_FULL,
    requiresOperatorApproval: true,
    mutatesProduction: true,
    deployCommand:
      'npx firebase deploy --config <generated-rollback-stageA.firebase.json> --only firestore:rules --project rebirth-os',
    rollbackProcedure:
      'Stage A is verified active across both 2feb021 legacy clients and current clients; proceed to ROLLBACK_HOSTING if needed.',
  },
  ROLLBACK_HOSTING: {
    id: 'ROLLBACK_HOSTING',
    expectedRulesFile: null,
    expectedHostingSource: `previous-release:${EXPECTED_LIVE_BASELINE_SHORT}`,
    requiredPrecedingStages: [],
    requiredBaseline: EXPECTED_LIVE_BASELINE_FULL,
    requiresOperatorApproval: true,
    mutatesProduction: true,
    deployCommand:
      'Confirm activeRulesStage is STAGE_A_RULES or ROLLBACK_TO_STAGE_A, then rollback Hosting in Firebase Console to 2feb021.',
    rollbackProcedure:
      'Verify https://rebirth-os.web.app serves 2feb021 cleanly while Stage A Expand Rules remain active.',
  },
};

export function normalizeRelPath(p) {
  return String(p || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .trim();
}

export function isRecognisedBaseline(baseline) {
  if (typeof baseline !== 'string') return false;
  const trimmed = baseline.trim();
  return trimmed === EXPECTED_LIVE_BASELINE_SHORT || trimmed === EXPECTED_LIVE_BASELINE_FULL;
}

export function normalizeRulesLineEndings(rulesText) {
  return String(rulesText).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function computeRulesArtifactSha256(rulesText) {
  const normalized = normalizeRulesLineEndings(rulesText);
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

export function loadRulesStageManifest(rootDir = process.cwd()) {
  const absPath = path.resolve(rootDir, RULES_STAGE_MANIFEST_REL);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Missing rules stage manifest at ${RULES_STAGE_MANIFEST_REL}.`);
  }
  const manifest = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  if (
    !manifest ||
    manifest.schemaVersion !== 'rules-stage-manifest-v1' ||
    manifest.lineEndingNormalization !== 'LF' ||
    !manifest.artifacts?.STAGE_A?.sha256 ||
    !manifest.artifacts?.STAGE_D?.sha256
  ) {
    throw new Error(`Invalid rules stage manifest at ${RULES_STAGE_MANIFEST_REL}.`);
  }
  return manifest;
}

/**
 * Exact digest-based Rules artifact identification (`AUD-3B13-1`).
 * Never uses permissive substring markers to authorise a Rules artifact; never
 * auto-refreshes expected hashes during validation.
 */
export function identifyRulesArtifactStage(rulesText, manifest = loadRulesStageManifest()) {
  if (typeof rulesText !== 'string' || rulesText.length === 0) {
    return { stage: 'UNKNOWN', sha256: null, matchedPath: null, trustedReleaseReference: null };
  }
  const sha256 = computeRulesArtifactSha256(rulesText);
  const stageA = manifest?.artifacts?.STAGE_A;
  const stageD = manifest?.artifacts?.STAGE_D;
  if (stageA && sha256 === stageA.sha256) {
    return {
      stage: 'STAGE_A',
      sha256,
      matchedPath: stageA.path,
      trustedReleaseReference: manifest.trustedReleaseReference ?? null,
    };
  }
  if (stageD && sha256 === stageD.sha256) {
    return {
      stage: 'STAGE_D',
      sha256,
      matchedPath: stageD.path,
      trustedReleaseReference: manifest.trustedReleaseReference ?? null,
    };
  }
  return {
    stage: 'UNKNOWN',
    sha256,
    matchedPath: null,
    trustedReleaseReference: manifest?.trustedReleaseReference ?? null,
  };
}

export function detectRulesStageMarkers(rulesText) {
  if (typeof rulesText !== 'string') {
    throw new Error('rulesText must be a string.');
  }
  const identity = identifyRulesArtifactStage(rulesText);
  return {
    sha256: identity.sha256,
    artifactStage: identity.stage,
    matchedPath: identity.matchedPath,
    isStageA: identity.stage === 'STAGE_A',
    isStageD: identity.stage === 'STAGE_D',
  };
}

function canonicalJsonStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : canonicalJsonStringify(item))).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJsonStringify(value[k])}`).join(',')}}`;
}

function computeInventoryDigest(raw) {
  const payload = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'evidenceDigest') continue;
    payload[k] = v;
  }
  return crypto.createHash('sha256').update(canonicalJsonStringify(payload), 'utf8').digest('hex');
}

function isNonNegInt(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

const REQUIRED_NESTED_SUMMARY_KEYS = [
  'totalPassportsDiscovered',
  'totalLocksDiscovered',
  'uniqueResources',
  'missingLocks',
  'duplicatePassports',
  'duplicatePassportIds',
  'duplicateLocks',
  'duplicateLockIds',
  'multipleLocksPerResource',
  'sharedPassportLocks',
  'crossResourceMismatches',
  'conflictingMappings',
  'missingResources',
  'malformedRecords',
  'safeBackfillCandidates',
  'quarantineCandidates',
];

function checkFreshness(scannedAt, nowMs, maxAgeHours) {
  if (typeof scannedAt !== 'string' || !scannedAt.trim()) {
    return { ok: false, error: 'Missing scannedAt timestamp.' };
  }
  const parsed = Date.parse(scannedAt);
  if (!Number.isFinite(parsed)) {
    return { ok: false, error: `Invalid scannedAt timestamp "${scannedAt}".` };
  }
  if (parsed > nowMs + 5 * 60 * 1000) {
    return { ok: false, error: `scannedAt timestamp "${scannedAt}" is in the future.` };
  }
  const ageMs = nowMs - parsed;
  if (ageMs > maxAgeHours * 60 * 60 * 1000) {
    return {
      ok: false,
      error: `Inventory report is stale (${Math.round(ageMs / 3600000)}h old; max ${maxAgeHours}h).`,
    };
  }
  return { ok: true, error: null };
}

/**
 * Strict fail-closed validator for versioned native `scanPassportLockInventory()` output (`AUD-3B13-4`).
 * Rejects flat hand-crafted summaries, stripped arrays, contradictory empty states, wrong project/release,
 * stale timestamps, incomplete collections, and invalid SHA-256 evidence digests.
 * NOTE: Schema + digest validity proves internal integrity only — callers must still bind Stage C/D
 * gates to trusted scanner execution or independently verified operator evidence.
 */
export function validateInventoryReportForPreflight(raw, options = {}) {
  const errors = [];
  const expectedProject = options.expectedProject ?? EXPECTED_PROJECT_ID;
  const expectedRelease = options.expectedRelease ?? EXPECTED_LIVE_BASELINE_FULL;
  const nowMs = options.nowMs ?? Date.now();
  const maxAgeHours = options.maxAgeHours ?? MAX_INVENTORY_AGE_HOURS;

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Inventory report must be a JSON object.'], normalized: null };
  }

  if (raw.schemaVersion !== LOCK_INVENTORY_SCHEMA_VERSION) {
    errors.push(
      `Unsupported or missing native scanner schemaVersion (expected "${LOCK_INVENTORY_SCHEMA_VERSION}", got "${String(raw.schemaVersion)}"). Flat hand-crafted reports are rejected.`,
    );
  }
  if (raw.projectId !== expectedProject) {
    errors.push(`Inventory projectId mismatch (expected "${expectedProject}", got "${String(raw.projectId)}").`);
  }
  if (
    typeof raw.releaseRef !== 'string' ||
    (raw.releaseRef !== expectedRelease && raw.releaseRef !== EXPECTED_LIVE_BASELINE_SHORT)
  ) {
    errors.push(`Inventory releaseRef mismatch (expected "${expectedRelease}", got "${String(raw.releaseRef)}").`);
  }
  if (raw.scope !== 'passports+locks' && raw.scope !== 'passports+locks+resources') {
    errors.push(`Invalid inventory scope "${String(raw.scope)}".`);
  }

  const fresh = checkFreshness(raw.scannedAt, nowMs, maxAgeHours);
  if (!fresh.ok) errors.push(fresh.error);

  if (typeof raw.evidenceDigest !== 'string' || !/^[a-f0-9]{64}$/.test(raw.evidenceDigest)) {
    errors.push('Missing or malformed SHA-256 evidenceDigest.');
  } else {
    const computed = computeInventoryDigest(raw);
    if (computed !== raw.evidenceDigest) {
      errors.push('evidenceDigest mismatch: inventory report contents were altered after scan.');
    }
  }

  if (raw.completed !== true) {
    errors.push(`Inventory scan not complete (completed=${String(raw.completed)}).`);
  }
  if (raw.status !== 'COMPLETE' && raw.status !== 'COMPLETE_EMPTY') {
    errors.push(`Inventory report status "${String(raw.status)}" is not a complete scan status.`);
  }
  if (!isNonNegInt(raw.failedPages) || raw.failedPages !== 0) {
    errors.push(`Inventory report failedPages must explicitly equal 0 (got ${String(raw.failedPages)}).`);
  }
  if (!isNonNegInt(raw.skippedRecords) || raw.skippedRecords !== 0) {
    errors.push(`Inventory report skippedRecords must explicitly equal 0 (got ${String(raw.skippedRecords)}).`);
  }
  if (!isNonNegInt(raw.totalDocumentsScanned)) {
    errors.push('Missing or non-integer totalDocumentsScanned.');
  }
  if (!isNonNegInt(raw.totalPagesProcessed)) {
    errors.push('Missing or non-integer totalPagesProcessed.');
  }

  const collections = raw.collections;
  let sumCollectionDocs = 0;
  if (!collections || typeof collections !== 'object' || Array.isArray(collections)) {
    errors.push('Missing native collections telemetry object.');
  } else {
    const requiredCols =
      raw.scope === 'passports+locks+resources'
        ? ['passports', 'resourcePassportLocks', 'resources']
        : ['passports', 'resourcePassportLocks'];
    for (const colName of requiredCols) {
      const tel = collections[colName];
      if (!tel || typeof tel !== 'object' || Array.isArray(tel)) {
        errors.push(`Missing collections.${colName} telemetry.`);
        continue;
      }
      if (tel.completed !== true) {
        errors.push(`collections.${colName}.completed must be true.`);
      }
      if (tel.status !== 'COMPLETE' && tel.status !== 'COMPLETE_EMPTY') {
        errors.push(`collections.${colName}.status "${String(tel.status)}" is incomplete.`);
      }
      if (!isNonNegInt(tel.failedPages) || tel.failedPages !== 0) {
        errors.push(`collections.${colName}.failedPages must equal 0.`);
      }
      if (!isNonNegInt(tel.skippedRecords) || tel.skippedRecords !== 0) {
        errors.push(`collections.${colName}.skippedRecords must equal 0.`);
      }
      if (tel.repeatedCursorDetected !== false) {
        errors.push(`collections.${colName}.repeatedCursorDetected must be false.`);
      }
      if (!isNonNegInt(tel.documentsScanned)) {
        errors.push(`Missing integer collections.${colName}.documentsScanned.`);
      } else {
        sumCollectionDocs += tel.documentsScanned;
      }
    }
    if (isNonNegInt(raw.totalDocumentsScanned) && sumCollectionDocs !== raw.totalDocumentsScanned) {
      errors.push(
        `totalDocumentsScanned (${raw.totalDocumentsScanned}) != sum of collections (${sumCollectionDocs}).`,
      );
    }
  }

  const plan = raw.plan;
  let counts = null;
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    errors.push('Missing native plan object.');
  } else {
    if (plan.inventoryComplete !== true) {
      errors.push(`plan.inventoryComplete must be true (got ${String(plan.inventoryComplete)}).`);
    }
    if (plan.eligibleForBackfill !== true) {
      errors.push(`plan.eligibleForBackfill must be true (got ${String(plan.eligibleForBackfill)}).`);
    }
    for (const arrKey of ['quarantine', 'duplicateConflicts', 'malformedRecords', 'readyToBackfill', 'alreadyLocked']) {
      if (!Array.isArray(plan[arrKey])) {
        errors.push(`Missing explicit plan.${arrKey} array (stripped arrays are rejected).`);
      }
    }
    const summary = plan.summary;
    if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
      errors.push('Missing plan.summary in native scanner result.');
    } else {
      if (summary.inventoryComplete !== true) {
        errors.push(`plan.summary.inventoryComplete must be true (got ${String(summary.inventoryComplete)}).`);
      }
      for (const key of REQUIRED_NESTED_SUMMARY_KEYS) {
        if (!isNonNegInt(summary[key])) {
          errors.push(`Missing or non-integer plan.summary.${key}.`);
        }
      }
      if (Array.isArray(plan.quarantine) && isNonNegInt(summary.quarantineCandidates) && plan.quarantine.length !== summary.quarantineCandidates) {
        errors.push(`Contradictory plan counts: quarantine.length=${plan.quarantine.length} != summary.quarantineCandidates=${summary.quarantineCandidates}.`);
      }
      if (Array.isArray(plan.duplicateConflicts) && isNonNegInt(summary.duplicatePassports) && plan.duplicateConflicts.length !== summary.duplicatePassports) {
        errors.push(`Contradictory plan counts: duplicateConflicts.length=${plan.duplicateConflicts.length} != summary.duplicatePassports=${summary.duplicatePassports}.`);
      }
      if (Array.isArray(plan.malformedRecords) && isNonNegInt(summary.malformedRecords) && plan.malformedRecords.length !== summary.malformedRecords) {
        errors.push(`Contradictory plan counts: malformedRecords.length=${plan.malformedRecords.length} != summary.malformedRecords=${summary.malformedRecords}.`);
      }
      if (Array.isArray(plan.readyToBackfill) && isNonNegInt(summary.safeBackfillCandidates) && plan.readyToBackfill.length !== summary.safeBackfillCandidates) {
        errors.push(`Contradictory plan counts: readyToBackfill.length=${plan.readyToBackfill.length} != summary.safeBackfillCandidates=${summary.safeBackfillCandidates}.`);
      }
      if (Array.isArray(raw.passports) && isNonNegInt(summary.totalPassportsDiscovered) && raw.passports.length !== summary.totalPassportsDiscovered) {
        errors.push(`passports.length (${raw.passports.length}) != summary.totalPassportsDiscovered (${summary.totalPassportsDiscovered}).`);
      }
      if (Array.isArray(raw.existingLocks) && isNonNegInt(summary.totalLocksDiscovered) && raw.existingLocks.length !== summary.totalLocksDiscovered) {
        errors.push(`existingLocks.length (${raw.existingLocks.length}) != summary.totalLocksDiscovered (${summary.totalLocksDiscovered}).`);
      }

      // Empty-state invariants
      if (raw.status === 'COMPLETE_EMPTY') {
        if (raw.totalDocumentsScanned !== 0 || sumCollectionDocs !== 0 || summary.totalPassportsDiscovered !== 0 || summary.totalLocksDiscovered !== 0 || summary.quarantineCandidates !== 0) {
          errors.push(`Contradictory COMPLETE_EMPTY report: totalDocumentsScanned=${String(raw.totalDocumentsScanned)}, collections=${sumCollectionDocs}, passports=${String(summary.totalPassportsDiscovered)}.`);
        }
      }
      if (raw.status === 'COMPLETE' && raw.totalDocumentsScanned === 0) {
        errors.push('COMPLETE status reported 0 totalDocumentsScanned; expected COMPLETE_EMPTY.');
      }

      if (errors.length === 0) {
        counts = {
          quarantineCount: summary.quarantineCandidates,
          duplicateConflictCount: summary.duplicatePassports,
          duplicateLocksCount: summary.duplicateLocks,
          conflictingMappingsCount: summary.conflictingMappings,
          malformedCount: summary.malformedRecords,
          missingResourcesCount: summary.missingResources,
          readyToBackfillCount: summary.safeBackfillCandidates,
        };
      }
    }
  }

  if (errors.length > 0 || !counts) {
    return { valid: false, errors, normalized: null };
  }

  const unresolvedConflictTotal =
    counts.quarantineCount +
    counts.duplicateConflictCount +
    counts.duplicateLocksCount +
    counts.conflictingMappingsCount +
    counts.malformedCount +
    counts.missingResourcesCount;

  return {
    valid: true,
    errors: [],
    normalized: {
      ...counts,
      unresolvedConflictTotal,
      totalDocumentsScanned: raw.totalDocumentsScanned,
      status: raw.status,
      schemaVersion: raw.schemaVersion,
      scannedAt: raw.scannedAt,
      evidenceDigest: raw.evidenceDigest,
    },
  };
}

export function validateTimelineInventoryReportForPreflight(raw, options = {}) {
  const errors = [];
  const expectedProject = options.expectedProject ?? EXPECTED_PROJECT_ID;
  const expectedRelease = options.expectedRelease ?? EXPECTED_LIVE_BASELINE_FULL;
  const nowMs = options.nowMs ?? Date.now();
  const maxAgeHours = options.maxAgeHours ?? MAX_INVENTORY_AGE_HOURS;

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Timeline inventory report must be a JSON object.'], normalized: null };
  }
  if (raw.schemaVersion !== TIMELINE_INVENTORY_SCHEMA_VERSION) {
    errors.push(`Unsupported timeline schemaVersion "${String(raw.schemaVersion)}".`);
  }
  if (raw.projectId !== expectedProject) {
    errors.push(`Timeline projectId mismatch (got "${String(raw.projectId)}").`);
  }
  if (raw.releaseRef !== expectedRelease && raw.releaseRef !== EXPECTED_LIVE_BASELINE_SHORT) {
    errors.push(`Timeline releaseRef mismatch (got "${String(raw.releaseRef)}").`);
  }
  const fresh = checkFreshness(raw.scannedAt, nowMs, maxAgeHours);
  if (!fresh.ok) errors.push(fresh.error);

  if (typeof raw.evidenceDigest !== 'string' || !/^[a-f0-9]{64}$/.test(raw.evidenceDigest)) {
    errors.push('Missing or malformed timeline SHA-256 evidenceDigest.');
  } else if (computeInventoryDigest(raw) !== raw.evidenceDigest) {
    errors.push('Timeline evidenceDigest mismatch.');
  }

  if (raw.completed !== true || (raw.status !== 'COMPLETE' && raw.status !== 'COMPLETE_EMPTY')) {
    errors.push('Timeline inventory scan is incomplete.');
  }
  if (!isNonNegInt(raw.failedPages) || raw.failedPages !== 0 || !isNonNegInt(raw.skippedRecords) || raw.skippedRecords !== 0) {
    errors.push('Timeline inventory must have failedPages=0 and skippedRecords=0.');
  }
  if (raw.status === 'COMPLETE_EMPTY' && raw.totalDocumentsScanned !== 0) {
    errors.push(`Contradictory timeline COMPLETE_EMPTY with totalDocumentsScanned=${String(raw.totalDocumentsScanned)}.`);
  }

  const plan = raw.plan;
  if (!plan || typeof plan !== 'object' || !Array.isArray(plan.quarantine) || !Array.isArray(plan.readyToBackfill) || !plan.summary) {
    errors.push('Timeline inventory missing native plan, arrays, or summary.');
  } else if (plan.inventoryComplete !== true || plan.eligibleForBackfill !== true) {
    errors.push('Timeline plan is not complete/eligible.');
  } else if (plan.quarantine.length !== plan.summary.quarantineCandidates || plan.readyToBackfill.length !== plan.summary.safeBackfillCandidates) {
    errors.push('Timeline plan array lengths disagree with summary counts.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, normalized: null };
  }

  const s = plan.summary;
  const outstandingWork =
    s.missingPublicEventIds +
    s.orphanedPublicEvents +
    s.indexMismatches +
    s.hashOrFieldMismatches +
    s.duplicateIds +
    s.oversizedTimelines +
    s.concurrentChanges +
    s.safeBackfillCandidates +
    s.quarantineCandidates;

  return {
    valid: true,
    errors: [],
    normalized: {
      outstandingWork,
      missingPublicEventIds: s.missingPublicEventIds,
      quarantineCount: s.quarantineCandidates,
      safeBackfillCandidates: s.safeBackfillCandidates,
      totalDocumentsScanned: raw.totalDocumentsScanned,
      status: raw.status,
    },
  };
}

/**
 * Explicit causal state machine validator for completed deployment history & rollback sequencing (`AUD-3B11-3`).
 */
export function validateStageSequence(completedStagesInput, targetStageId, activeRulesStageInput) {
  const errors = [];
  if (!Array.isArray(completedStagesInput)) {
    return {
      ok: false,
      errors: ['completedStages must be an array.'],
      derivedActiveRulesStage: null,
    };
  }

  const seen = new Set();
  const ordered = [];
  for (const rawStage of completedStagesInput) {
    const s = String(rawStage || '').trim();
    if (!s) continue;
    if (!Object.hasOwn(DEPLOYMENT_STAGES, s)) {
      errors.push(`Unknown stage "${s}" in completedStages.`);
      continue;
    }
    if (seen.has(s)) {
      errors.push(`Duplicate stage "${s}" in completedStages.`);
      continue;
    }
    seen.add(s);
    ordered.push(s);
  }

  // Enforce causal order among completedStages
  let sawStageA = false;
  let sawStageB = false;
  let sawStageCInv = false;
  let sawStageD = false;
  let sawRollbackToA = false;
  let derivedActiveRulesStage = null;

  for (const s of ordered) {
    if (s === 'STAGE_A_RULES') {
      sawStageA = true;
      derivedActiveRulesStage = 'STAGE_A_RULES';
    } else if (s === 'STAGE_B_HOSTING') {
      if (!sawStageA) errors.push('Contradictory history: STAGE_B_HOSTING completed before STAGE_A_RULES.');
      sawStageB = true;
    } else if (s === 'STAGE_C_READ_ONLY_INVENTORY') {
      if (!sawStageB) errors.push('Contradictory history: STAGE_C_READ_ONLY_INVENTORY completed before STAGE_B_HOSTING.');
      sawStageCInv = true;
    } else if (s === 'STAGE_C_AUTHORISED_BACKFILL') {
      if (!sawStageCInv) errors.push('Contradictory history: STAGE_C_AUTHORISED_BACKFILL completed before STAGE_C_READ_ONLY_INVENTORY.');
    } else if (s === 'STAGE_D_STRICT_RULES') {
      if (!sawStageCInv || !sawStageB || !sawStageA) {
        errors.push('Contradictory history: STAGE_D_STRICT_RULES recorded without prior Stage A/B/C completion.');
      }
      sawStageD = true;
      sawRollbackToA = false;
      derivedActiveRulesStage = 'STAGE_D_STRICT_RULES';
    } else if (s === 'ROLLBACK_TO_STAGE_A') {
      sawRollbackToA = true;
      derivedActiveRulesStage = 'ROLLBACK_TO_STAGE_A';
    } else if (s === 'ROLLBACK_HOSTING') {
      if (derivedActiveRulesStage !== 'STAGE_A_RULES' && derivedActiveRulesStage !== 'ROLLBACK_TO_STAGE_A') {
        errors.push('Contradictory history: ROLLBACK_HOSTING recorded without active Stage A Rules.');
      }
    }
  }

  const stageMeta = DEPLOYMENT_STAGES[targetStageId];
  if (stageMeta) {
    const missingPrereqs = stageMeta.requiredPrecedingStages.filter((req) => !seen.has(req));
    if (missingPrereqs.length > 0) {
      errors.push(`Missing required preceding stage(s): ${missingPrereqs.join(', ')}.`);
    }
  }

  const activeRules = typeof activeRulesStageInput === 'string' ? activeRulesStageInput.trim() : '';
  if (derivedActiveRulesStage && activeRules) {
    const activeIsStageA = activeRules === 'STAGE_A_RULES' || activeRules === 'ROLLBACK_TO_STAGE_A';
    const derivedIsStageA =
      derivedActiveRulesStage === 'STAGE_A_RULES' || derivedActiveRulesStage === 'ROLLBACK_TO_STAGE_A';
    if (activeIsStageA !== derivedIsStageA) {
      errors.push(
        `Contradictory state: completedStages derives activeRulesStage=${derivedActiveRulesStage}, which conflicts with activeRulesStage=${activeRules}.`,
      );
    }
  }

  if (targetStageId === 'ROLLBACK_HOSTING') {
    if (sawStageD && !sawRollbackToA) {
      errors.push(
        'UNSAFE ROLLBACK BLOCKED: STAGE_D_STRICT_RULES was completed without a subsequent validated ROLLBACK_TO_STAGE_A.',
      );
    }
    const effective = activeRules || derivedActiveRulesStage || '';
    if (effective !== 'STAGE_A_RULES' && effective !== 'ROLLBACK_TO_STAGE_A') {
      errors.push(
        `UNSAFE ROLLBACK BLOCKED: activeRulesStage="${effective || '(unknown)'}". Deploy ROLLBACK_TO_STAGE_A first.`,
      );
    }
  }

  return { ok: errors.length === 0, errors, derivedActiveRulesStage };
}

/**
 * Generates a deterministic stage-scoped Firebase configuration without modifying `firebase.json`.
 */
export function generateStageFirebaseConfig(baseFirebaseJson, stageId) {
  const stage = DEPLOYMENT_STAGES[stageId];
  if (!stage) {
    throw new Error(`Cannot generate config for invalid deployment stage: ${String(stageId)}`);
  }

  const clone = JSON.parse(JSON.stringify(baseFirebaseJson || {}));
  if (stage.expectedRulesFile) {
    clone.firestore = {
      ...(clone.firestore || {}),
      rules: stage.expectedRulesFile,
    };
  }
  return clone;
}

const VALUE_FLAGS = new Map([
  ['--stage', 'stage'],
  ['--project', 'project'],
  ['--baseline', 'baseline'],
  ['--commit', 'expectedCommit'],
  ['--completed-stages', 'completedStages'],
  ['--active-rules-stage', 'activeRulesStage'],
  ['--inventory-report', 'inventoryReportPath'],
  ['--timeline-inventory-report', 'timelineInventoryReportPath'],
  ['--operator-approval', 'operatorApproval'],
  ['--rules-file', 'selectedRulesFile'],
  ['--emit-config', 'emitConfigPath'],
]);

/**
 * Strict fail-closed CLI parser (`AUD-3B11-3`): rejects unknown flags, duplicate flags,
 * missing flag values, and stray positional arguments.
 */
export function parsePreflightCliArgs(argv) {
  const parsed = {
    stage: null,
    project: EXPECTED_PROJECT_ID,
    baseline: null,
    expectedCommit: null,
    completedStages: [],
    activeRulesStage: null,
    inventoryReportPath: null,
    timelineInventoryReportPath: null,
    operatorApproval: null,
    selectedRulesFile: null,
    emitConfigPath: null,
    allowOverwriteGenerated: false,
  };
  const seenFlags = new Set();

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      throw new Error(`Unexpected positional argument: "${arg}".`);
    }
    if (seenFlags.has(arg)) {
      throw new Error(`Duplicate CLI flag is not permitted: "${arg}".`);
    }
    seenFlags.add(arg);

    if (arg === '--allow-overwrite-generated') {
      parsed.allowOverwriteGenerated = true;
      continue;
    }

    const field = VALUE_FLAGS.get(arg);
    if (!field) {
      throw new Error(`Unknown CLI flag: "${arg}".`);
    }

    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      throw new Error(`Missing value for CLI flag "${arg}".`);
    }
    i += 1;

    if (field === 'completedStages') {
      parsed.completedStages = next
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      parsed[field] = next.trim();
    }
  }

  return parsed;
}

const PROTECTED_ROOT_FILES = new Set([
  'firebase.json',
  '.firebaserc',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
]);

const PROTECTED_PREFIXES = ['firebase/', 'src/', 'docs/', 'tests/', 'scripts/', '.git/'];

/**
 * Validates `--emit-config` output destination (`AUD-3B11-3`): blocks protected repository files,
 * path traversal outside `rootDir`, non-`.json` outputs, and overwrites unless explicitly enabled.
 */
export function validateEmitConfigDestination(rootDir, emitConfigPath, allowOverwrite = false, fileExistsFn = fs.existsSync) {
  if (typeof emitConfigPath !== 'string' || !emitConfigPath.trim()) {
    return { ok: false, error: 'Missing non-empty --emit-config output path.', absPath: null };
  }
  const absRoot = path.resolve(rootDir);
  const absOut = path.resolve(absRoot, emitConfigPath.trim());
  const rel = normalizeRelPath(path.relative(absRoot, absOut));

  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    return { ok: false, error: `Path traversal outside workspace root is prohibited: "${emitConfigPath}".`, absPath: null };
  }
  if (!rel.toLowerCase().endsWith('.json')) {
    return { ok: false, error: `Generated config destination must end with .json: "${rel}".`, absPath: null };
  }
  if (PROTECTED_ROOT_FILES.has(rel.toLowerCase()) || PROTECTED_PREFIXES.some((prefix) => rel.toLowerCase().startsWith(prefix))) {
    return { ok: false, error: `Refusing to write generated config over protected repository path "${rel}". Use an explicit temp/generated location (e.g. .tmp/stageA.firebase.json).`, absPath: null };
  }
  if (fileExistsFn(absOut) && allowOverwrite !== true) {
    return { ok: false, error: `Destination "${rel}" already exists. Remove it first or pass --allow-overwrite-generated.`, absPath: null };
  }
  return { ok: true, error: null, absPath: absOut, relPath: rel };
}

/**
 * Pure, fail-closed deployment preflight evaluator (`RT-OPS-1`, `AUD-3B11-2`, `AUD-3B11-3`).
 */
export function evaluateDeploymentPreflight(input) {
  const checks = [];
  const addCheck = (name, ok, detail) => {
    checks.push({ name, ok: Boolean(ok), detail });
  };

  if (input.cliParseError) {
    addCheck('CLI argument syntax valid', false, input.cliParseError);
  }

  const stageId = typeof input.stage === 'string' ? input.stage.trim() : '';
  const stageMeta =
    stageId && Object.hasOwn(DEPLOYMENT_STAGES, stageId)
      ? DEPLOYMENT_STAGES[stageId]
      : null;

  addCheck(
    'Explicit deployment stage selected',
    Boolean(stageMeta),
    stageMeta
      ? `stage=${stageMeta.id}`
      : `Missing or invalid --stage "${stageId || '(none)'}". Valid stages: ${DEPLOYMENT_STAGE_ORDER.join(', ')}`,
  );

  addCheck(
    'Git branch is main',
    input.branch === 'main',
    `branch=${input.branch || '(detached)'}`,
  );

  const dirtyLines = (input.gitStatusShort || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const dirtyCount = dirtyLines.length;
  addCheck(
    'Working tree clean before production stage',
    stageMeta && !stageMeta.mutatesProduction ? true : dirtyCount === 0,
    dirtyCount === 0
      ? 'clean'
      : stageMeta && !stageMeta.mutatesProduction
        ? `read-only stage (${dirtyCount} local modified/untracked path(s))`
        : `${dirtyCount} dirty path(s) present; cannot run production-mutating deploy from dirty tree`,
  );

  const projectMatches =
    input.project === EXPECTED_PROJECT_ID && input.firebasercDefault === EXPECTED_PROJECT_ID;
  addCheck(
    'Firebase project strictly scoped to rebirth-os',
    projectMatches,
    `requested=${input.project || '(missing)'}, .firebaserc=${input.firebasercDefault || '(missing)'}`,
  );

  const baselineOk = isRecognisedBaseline(input.baseline);
  addCheck(
    'Live production baseline recognised (2feb021)',
    baselineOk,
    baselineOk
      ? `baseline=${input.baseline}`
      : `Unrecognised or missing baseline "${input.baseline || '(none)'}"; expected ${EXPECTED_LIVE_BASELINE_SHORT}`,
  );

  if (input.expectedCommit) {
    const headOk =
      typeof input.headSha === 'string' &&
      (input.headSha === input.expectedCommit || input.headSha.startsWith(input.expectedCommit));
    addCheck(
      'HEAD commit matches --commit',
      headOk,
      `HEAD=${String(input.headSha || '').slice(0, 7)} expected=${input.expectedCommit}`,
    );
  }

  addCheck(
    'App Check site key configured cleanly (.env.local)',
    Boolean(input.envLocalHasAppCheckKey),
    input.envLocalHasAppCheckKey ? 'configured (masked)' : 'missing VITE_FIREBASE_APP_CHECK_SITE_KEY',
  );

  const targetKeys = Object.keys(input.baseFirebaseJson || {}).filter((k) => k !== 'emulators');
  const onlyExpectedTargets =
    targetKeys.includes('firestore') &&
    targetKeys.includes('hosting') &&
    targetKeys.every((k) => ['firestore', 'hosting'].includes(k));
  addCheck(
    'firebase.json targets scoped (firestore + hosting)',
    onlyExpectedTargets,
    `targets=${targetKeys.join(', ') || '(none)'}`,
  );

  const approval = typeof input.operatorApproval === 'string' ? input.operatorApproval.trim() : '';
  addCheck(
    'Explicit operator approval recorded',
    approval.length >= 5,
    approval.length >= 5
      ? `approval="${approval}"`
      : 'Missing --operator-approval reference (at least 5 characters required)',
  );

  if (!stageMeta) {
    return {
      ok: false,
      stage: null,
      summary: {
        stage: stageId || '(missing)',
        project: input.project || '(missing)',
        rulesFile: '(none)',
        baseline: input.baseline || '(missing)',
        mutatesProduction: true,
        deployCommand: '(blocked)',
        rollbackProcedure: '(blocked)',
      },
      checks,
      stageConfig: null,
    };
  }

  const seq = validateStageSequence(
    input.completedStages ?? [],
    stageMeta.id,
    input.activeRulesStage ?? null,
  );
  addCheck(
    'Deployment stage state machine & rollback sequencing valid',
    seq.ok,
    seq.ok
      ? `prerequisites=[${stageMeta.requiredPrecedingStages.join(', ') || 'none'}]`
      : seq.errors.join(' | '),
  );

  if (stageMeta.id === 'STAGE_B_HOSTING') {
    addCheck(
      'Production Hosting bundle built (dist/index.html)',
      Boolean(input.distIndexExists),
      input.distIndexExists ? 'dist/index.html present' : 'Missing dist/index.html (run npm run build)',
    );
  }

  const effectiveRulesFile = normalizeRelPath(
    input.selectedRulesFile || stageMeta.expectedRulesFile || '',
  );
  const generatedStageConfig =
    stageMeta.expectedRulesFile && input.baseFirebaseJson
      ? generateStageFirebaseConfig(input.baseFirebaseJson, stageMeta.id)
      : null;
  if (stageMeta.expectedRulesFile) {
    const resolvedConfigRules = normalizeRelPath(generatedStageConfig?.firestore?.rules || '');
    const pathMatchesStage =
      effectiveRulesFile === normalizeRelPath(stageMeta.expectedRulesFile) &&
      resolvedConfigRules === normalizeRelPath(stageMeta.expectedRulesFile);
    const rulesContent = typeof input.rulesText === 'string' ? input.rulesText : null;
    const manifest = input.rulesStageManifest ?? loadRulesStageManifest(input.rootDir ?? process.cwd());
    let digestOk = false;
    let digestDetail = 'Missing rules file content';

    if (rulesContent !== null) {
      const identity = identifyRulesArtifactStage(rulesContent, manifest);
      const releaseOk = identity.trustedReleaseReference === EXPECTED_LIVE_BASELINE_FULL;
      if (stageMeta.id === 'STAGE_A_RULES' || stageMeta.id === 'ROLLBACK_TO_STAGE_A') {
        digestOk = identity.stage === 'STAGE_A' && releaseOk && normalizeRelPath(identity.matchedPath) === effectiveRulesFile;
        digestDetail = digestOk
          ? `Exact manifest digest match for STAGE_A (${identity.sha256.slice(0, 12)}…, release ${EXPECTED_LIVE_BASELINE_SHORT})`
          : `Rules artifact digest mismatch for STAGE_A (got stage=${identity.stage}, sha256=${String(identity.sha256).slice(0, 12)}…)`;
      } else if (stageMeta.id === 'STAGE_D_STRICT_RULES') {
        digestOk = identity.stage === 'STAGE_D' && releaseOk && normalizeRelPath(identity.matchedPath) === effectiveRulesFile;
        digestDetail = digestOk
          ? `Exact manifest digest match for STAGE_D (${identity.sha256.slice(0, 12)}…, release ${EXPECTED_LIVE_BASELINE_SHORT})`
          : `Rules artifact digest mismatch for STAGE_D (got stage=${identity.stage}, sha256=${String(identity.sha256).slice(0, 12)}…)`;
      }
    }

    addCheck(
      'Selected Rules file matches exact reviewed stage manifest digest',
      pathMatchesStage && rulesContent !== null && digestOk,
      !pathMatchesStage
        ? `Rules mismatch: selected="${effectiveRulesFile}", generatedConfig="${resolvedConfigRules}", required="${stageMeta.expectedRulesFile}"`
        : digestDetail,
    );
  }

  if (
    stageMeta.id === 'STAGE_C_AUTHORISED_BACKFILL' ||
    stageMeta.id === 'STAGE_D_STRICT_RULES'
  ) {
    const invVal = validateInventoryReportForPreflight(input.inventoryReport, {
      expectedProject: input.project ?? EXPECTED_PROJECT_ID,
      expectedRelease: EXPECTED_LIVE_BASELINE_FULL,
      nowMs: input.nowMs,
      maxAgeHours: input.maxInventoryAgeHours,
    });
    addCheck(
      'Stage C read-only lock inventory contract valid & complete',
      invVal.valid,
      invVal.valid
        ? `schema=${invVal.normalized.schemaVersion}, status=${invVal.normalized.status}, scanned=${invVal.normalized.totalDocumentsScanned}, digest=${invVal.normalized.evidenceDigest.slice(0, 12)}…`
        : invVal.errors.join(' | '),
    );

    const zeroConflicts = invVal.valid && invVal.normalized.unresolvedConflictTotal === 0;
    addCheck(
      'Zero unresolved passport lock conflicts or quarantine records',
      zeroConflicts,
      invVal.valid
        ? `unresolvedConflicts=${invVal.normalized.unresolvedConflictTotal} (quarantine=${invVal.normalized.quarantineCount}, dupPassports=${invVal.normalized.duplicateConflictCount}, dupLocks=${invVal.normalized.duplicateLocksCount}, mappings=${invVal.normalized.conflictingMappingsCount}, malformed=${invVal.normalized.malformedCount}, missingRes=${invVal.normalized.missingResourcesCount})`
        : 'Blocked until valid native complete inventory report is supplied',
    );

    if (stageMeta.id === 'STAGE_D_STRICT_RULES') {
      const zeroBackfill = invVal.valid && invVal.normalized.readyToBackfillCount === 0;
      addCheck(
        'Zero un-backfilled legacy passports remain before Stage D',
        zeroBackfill,
        invVal.valid
          ? `readyToBackfillCount=${invVal.normalized.readyToBackfillCount}`
          : 'Blocked until valid native complete inventory confirms zero backfill candidates',
      );

      const timelineVal = validateTimelineInventoryReportForPreflight(input.timelineInventoryReport, {
        expectedProject: input.project ?? EXPECTED_PROJECT_ID,
        expectedRelease: EXPECTED_LIVE_BASELINE_FULL,
        nowMs: input.nowMs,
        maxAgeHours: input.maxInventoryAgeHours,
      });
      addCheck(
        'Stage C public timeline inventory complete with zero outstanding work',
        timelineVal.valid && timelineVal.normalized.outstandingWork === 0,
        timelineVal.valid
          ? `status=${timelineVal.normalized.status}, outstandingWork=${timelineVal.normalized.outstandingWork}, missingIndex=${timelineVal.normalized.missingPublicEventIds}, quarantine=${timelineVal.normalized.quarantineCount}`
          : timelineVal.errors.join(' | '),
      );
    }
  }

  if (input.emitConfigDestinationCheck) {
    addCheck(
      'Generated config destination path safe',
      input.emitConfigDestinationCheck.ok,
      input.emitConfigDestinationCheck.ok
        ? `destination=${input.emitConfigDestinationCheck.relPath}`
        : input.emitConfigDestinationCheck.error,
    );
  }

  const allOk = checks.every((c) => c.ok);
  const stageConfig = generatedStageConfig;

  return {
    ok: allOk,
    stage: stageMeta,
    summary: {
      stage: stageMeta.id,
      project: input.project || EXPECTED_PROJECT_ID,
      rulesFile: stageMeta.expectedRulesFile ?? '(not deployed in this stage)',
      baseline: input.baseline || '(missing)',
      mutatesProduction: stageMeta.mutatesProduction,
      deployCommand: stageMeta.deployCommand,
      rollbackProcedure: stageMeta.rollbackProcedure,
    },
    checks,
    stageConfig,
  };
}

export function loadPreflightInputsFromDisk(rootDir, cliArgs) {
  const firebasercPath = path.join(rootDir, '.firebaserc');
  const firebaserc = fs.existsSync(firebasercPath)
    ? JSON.parse(fs.readFileSync(firebasercPath, 'utf8'))
    : null;

  const firebaseJsonPath = path.join(rootDir, 'firebase.json');
  const baseFirebaseJson = fs.existsSync(firebaseJsonPath)
    ? JSON.parse(fs.readFileSync(firebaseJsonPath, 'utf8'))
    : null;

  const envLocalPath = path.join(rootDir, '.env.local');
  const envLocalHasAppCheckKey =
    fs.existsSync(envLocalPath) &&
    /^VITE_FIREBASE_APP_CHECK_SITE_KEY=.+/m.test(fs.readFileSync(envLocalPath, 'utf8'));

  const distIndexExists = fs.existsSync(path.join(rootDir, 'dist', 'index.html'));

  const stageMeta = cliArgs.stage ? DEPLOYMENT_STAGES[cliArgs.stage] ?? null : null;
  const rulesPathToRead =
    cliArgs.selectedRulesFile || (stageMeta?.expectedRulesFile ?? null);
  let rulesText = null;
  if (rulesPathToRead) {
    const absRulesPath = path.resolve(rootDir, rulesPathToRead);
    if (fs.existsSync(absRulesPath)) {
      rulesText = fs.readFileSync(absRulesPath, 'utf8');
    }
  }

  let inventoryReport = null;
  if (cliArgs.inventoryReportPath) {
    const absInv = path.resolve(rootDir, cliArgs.inventoryReportPath);
    if (fs.existsSync(absInv)) {
      inventoryReport = JSON.parse(fs.readFileSync(absInv, 'utf8'));
    }
  }

  let timelineInventoryReport = null;
  if (cliArgs.timelineInventoryReportPath) {
    const absTime = path.resolve(rootDir, cliArgs.timelineInventoryReportPath);
    if (fs.existsSync(absTime)) {
      timelineInventoryReport = JSON.parse(fs.readFileSync(absTime, 'utf8'));
    }
  }

  const emitConfigDestinationCheck = cliArgs.emitConfigPath
    ? validateEmitConfigDestination(
        rootDir,
        cliArgs.emitConfigPath,
        Boolean(cliArgs.allowOverwriteGenerated),
      )
    : null;

  return {
    firebasercDefault: firebaserc?.projects?.default ?? null,
    baseFirebaseJson,
    envLocalHasAppCheckKey,
    distIndexExists,
    rulesText,
    inventoryReport,
    timelineInventoryReport,
    selectedRulesFile: rulesPathToRead,
    emitConfigDestinationCheck,
  };
}
