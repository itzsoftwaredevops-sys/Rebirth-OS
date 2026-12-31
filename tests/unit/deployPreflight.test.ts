import { registrationRules } from '../security/registrationModes';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  scanPassportLockInventory,
  type CollectionPageFetcher,
} from '@/services/passportLockInventoryScanner';
import {
  scanPassportTimelineInventory,
  type TimelinePageFetcher,
} from '@/services/passportTimelineInventoryScanner';
import {
  EXPECTED_LIVE_BASELINE_FULL,
  EXPECTED_LIVE_BASELINE_SHORT,
  EXPECTED_PROJECT_ID,
  STAGE_A_RULES_REL,
  STAGE_D_RULES_REL,
  detectRulesStageMarkers,
  evaluateDeploymentPreflight,
  generateStageFirebaseConfig,
  identifyRulesArtifactStage,
  parsePreflightCliArgs,
  validateEmitConfigDestination,
  validateInventoryReportForPreflight,
  validateTimelineInventoryReportForPreflight,
} from '../../scripts/deploy-preflight-core.mjs';

const stageARules = fs.readFileSync(path.resolve(process.cwd(), STAGE_A_RULES_REL), 'utf8');
const stageDRules = fs.readFileSync(path.resolve(process.cwd(), STAGE_D_RULES_REL), 'utf8');
const baseFirebaseJson = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8'),
);

async function makeCleanNativeLockInventory(overrides: Record<string, unknown> = {}) {
  const fetchPage: CollectionPageFetcher = async () => ({
    docs: [],
    nextCursor: null,
    hasMore: false,
  });
  const base = await scanPassportLockInventory({ fetchPage, pageSize: 50 });
  return { ...base, ...overrides };
}

async function makeCleanNativeTimelineInventory(overrides: Record<string, unknown> = {}) {
  const fetchPage: TimelinePageFetcher = async () => ({
    docs: [],
    nextCursor: null,
    hasMore: false,
  });
  const base = await scanPassportTimelineInventory({ fetchPage, pageSize: 50 });
  return { ...base, ...overrides };
}

function makeBaseInput(overrides: Record<string, unknown> = {}) {
  return {
    stage: 'STAGE_A_RULES',
    project: EXPECTED_PROJECT_ID,
    baseline: EXPECTED_LIVE_BASELINE_SHORT,
    branch: 'main',
    gitStatusShort: '',
    headSha: '138c5c5747fe3b35d01a30861aba945d3dd9d3a3',
    firebasercDefault: EXPECTED_PROJECT_ID,
    baseFirebaseJson,
    envLocalHasAppCheckKey: true,
    distIndexExists: true,
    completedStages: [],
    activeRulesStage: null,
    inventoryReport: null,
    timelineInventoryReport: null,
    operatorApproval: 'OP-AUTH-2026-12-30-001',
    selectedRulesFile: STAGE_A_RULES_REL,
    rulesText: stageARules,
    ...overrides,
  };
}

describe('RT-OPS-1, AUD-3B13-1 & AUD-3B13-4 Stage-aware deployment guardrails', () => {
  it('approves valid STAGE_A_RULES selection via exact manifest digest and generates non-destructive Stage A config', () => {
    const res = evaluateDeploymentPreflight(makeBaseInput());
    expect(res.ok).toBe(true);
    expect(res.summary.stage).toBe('STAGE_A_RULES');
    expect(res.summary.rulesFile).toBe(STAGE_A_RULES_REL);
    const gen = generateStageFirebaseConfig(baseFirebaseJson, 'STAGE_A_RULES');
    expect(gen.firestore?.rules).toBe(STAGE_A_RULES_REL);
    expect(baseFirebaseJson.firestore.rules).toBe(STAGE_D_RULES_REL);

    // CRLF normalization produces identical manifest identity
    const crlfA = stageARules.replace(/\r?\n/g, '\r\n');
    expect(identifyRulesArtifactStage(crlfA).stage).toBe('STAGE_A');
  });

  it('pins the open-registration release and rejects previously closed-registration artifacts', () => {
    for (const stage of ['A', 'D'] as const) {
      const open = registrationRules(stage, false);
      const closed = registrationRules(stage, true);
      expect(identifyRulesArtifactStage(closed).stage).toBe('UNKNOWN');
      expect(identifyRulesArtifactStage(open).stage).toBe(stage === 'A' ? 'STAGE_A' : 'STAGE_D');
      expect(identifyRulesArtifactStage(open + ' ').stage).toBe('UNKNOWN');
    }
  });

  it('AUD-3B13-1 rejects truncated, mixed, permissive, catch-all appended, swapped, and legacy 2feb021 rules', () => {
    expect(detectRulesStageMarkers(stageARules).isStageA).toBe(true);
    expect(detectRulesStageMarkers(stageDRules).isStageD).toBe(true);

    const truncatedD = stageDRules.slice(Math.floor(stageDRules.length / 2));
    const mixedAD = `${stageARules}\n${stageDRules}`;
    const minimalPermissive = 'allow read, write: if true; allow list: if isPlatformAdmin();';
    const catchAllAppended = `${stageDRules}\nmatch /{p=**} { allow read, write: if true; }`;
    const legacyRules = execSync(`git show ${EXPECTED_LIVE_BASELINE_SHORT}:firebase/firestore.rules`, {
      encoding: 'utf8',
    });

    for (const bad of [truncatedD, mixedAD, minimalPermissive, catchAllAppended, legacyRules, '']) {
      expect(identifyRulesArtifactStage(bad).stage).toBe('UNKNOWN');
      expect(detectRulesStageMarkers(bad).isStageA).toBe(false);
      expect(detectRulesStageMarkers(bad).isStageD).toBe(false);
    }

    // Swapped path vs content blocked
    expect(
      evaluateDeploymentPreflight(
        makeBaseInput({ stage: 'STAGE_A_RULES', selectedRulesFile: STAGE_A_RULES_REL, rulesText: stageDRules }),
      ).ok,
    ).toBe(false);
    expect(
      evaluateDeploymentPreflight(
        makeBaseInput({ stage: 'STAGE_D_STRICT_RULES', selectedRulesFile: STAGE_D_RULES_REL, rulesText: stageARules }),
      ).ok,
    ).toBe(false);
  });

  it('approves valid STAGE_B_HOSTING when Stage A completed and dist bundle exists', () => {
    const res = evaluateDeploymentPreflight(
      makeBaseInput({
        stage: 'STAGE_B_HOSTING',
        completedStages: ['STAGE_A_RULES'],
        selectedRulesFile: null,
        rulesText: null,
      }),
    );
    expect(res.ok).toBe(true);
  });

  it('fails closed on missing/invalid stage, wrong project, or wrong baseline', () => {
    expect(evaluateDeploymentPreflight(makeBaseInput({ stage: null })).ok).toBe(false);
    expect(evaluateDeploymentPreflight(makeBaseInput({ stage: 'STAGE_Z_UNKNOWN' })).ok).toBe(false);
    expect(evaluateDeploymentPreflight(makeBaseInput({ project: 'rebirth-os-staging' })).ok).toBe(false);
    expect(evaluateDeploymentPreflight(makeBaseInput({ baseline: 'deadbeef' })).ok).toBe(false);
    expect(evaluateDeploymentPreflight(makeBaseInput({ baseline: EXPECTED_LIVE_BASELINE_FULL })).ok).toBe(true);
  });

  describe('AUD-3B11-2 & AUD-3B13-4 Native scanner provenance & Stage D dual-inventory gates', () => {
    it('BLOCKS raw scanner output with quarantine items on backfill and Stage D', async () => {
      const fetchPage: CollectionPageFetcher = async (col) => {
        if (col === 'passports') {
          return {
            docs: [
              { id: 'p1', data: { resourceId: 'res-dup', ownerUid: 'u1', organisationId: null, passportNumber: 'REB-1', createdAt: '2026-12-01T00:00:00Z' } },
              { id: 'p2', data: { resourceId: 'res-dup', ownerUid: 'u1', organisationId: null, passportNumber: 'REB-2', createdAt: '2026-12-02T00:00:00Z' } },
            ],
            nextCursor: 'p2',
            hasMore: false,
          };
        }
        return { docs: [], nextCursor: null, hasMore: false };
      };

      const scanWithConflicts = await scanPassportLockInventory({ fetchPage, pageSize: 10 });
      expect(scanWithConflicts.plan.quarantine).toHaveLength(1);
      expect(validateInventoryReportForPreflight(scanWithConflicts).valid).toBe(true);

      const backfill = evaluateDeploymentPreflight(
        makeBaseInput({
          stage: 'STAGE_C_AUTHORISED_BACKFILL',
          completedStages: ['STAGE_A_RULES', 'STAGE_B_HOSTING', 'STAGE_C_READ_ONLY_INVENTORY'],
          selectedRulesFile: null,
          rulesText: null,
          inventoryReport: scanWithConflicts,
        }),
      );
      expect(backfill.ok).toBe(false);
    });

    it('rejects flat hand-crafted reports, stripped plan.quarantine, fabricated COMPLETE_EMPTY(500), stale scans, tampered digest, and wrong project/release', async () => {
      const clean = await makeCleanNativeLockInventory();

      // Flat report without native scanner envelope
      expect(
        validateInventoryReportForPreflight({
          completed: true,
          status: 'COMPLETE',
          failedPages: 0,
          skippedRecords: 0,
          quarantineCount: 0,
          duplicateConflictCount: 0,
          duplicateLocksCount: 0,
          conflictingMappingsCount: 0,
          malformedCount: 0,
          missingResourcesCount: 0,
          readyToBackfillCount: 0,
          totalDocumentsScanned: 0,
        }).valid,
      ).toBe(false);

      // Stripped plan.quarantine array
      const stripped = structuredClone(clean) as unknown as Record<string, unknown>;
      delete (stripped.plan as Record<string, unknown>).quarantine;
      expect(validateInventoryReportForPreflight(stripped).valid).toBe(false);

      // Fabricated COMPLETE_EMPTY with 500 documents
      const fakeEmpty = { ...clean, status: 'COMPLETE_EMPTY', totalDocumentsScanned: 500 };
      expect(validateInventoryReportForPreflight(fakeEmpty).valid).toBe(false);

      // Stale report (older than 7 days)
      const stale = await makeCleanNativeLockInventory({ scannedAt: '2020-01-01T00:00:00.000Z' });
      expect(validateInventoryReportForPreflight(stale).valid).toBe(false);

      // Wrong project & release
      expect(validateInventoryReportForPreflight(await makeCleanNativeLockInventory({ projectId: 'other-project' })).valid).toBe(false);
      expect(validateInventoryReportForPreflight(await makeCleanNativeLockInventory({ releaseRef: 'deadbeef' })).valid).toBe(false);

      // Tampered digest / altered field after scan
      expect(validateInventoryReportForPreflight({ ...clean, totalDocumentsScanned: 1 }).valid).toBe(false);
      expect(validateInventoryReportForPreflight({ ...clean, evidenceDigest: '0'.repeat(64) }).valid).toBe(false);
    });

    it('requires BOTH clean native lock inventory AND clean native timeline inventory for STAGE_D_STRICT_RULES', async () => {
      const cleanLock = await makeCleanNativeLockInventory();
      const cleanTimeline = await makeCleanNativeTimelineInventory();
      expect(validateTimelineInventoryReportForPreflight(cleanTimeline).valid).toBe(true);

      // Missing timeline inventory blocks Stage D
      const withoutTimeline = evaluateDeploymentPreflight(
        makeBaseInput({
          stage: 'STAGE_D_STRICT_RULES',
          selectedRulesFile: STAGE_D_RULES_REL,
          rulesText: stageDRules,
          completedStages: ['STAGE_A_RULES', 'STAGE_B_HOSTING', 'STAGE_C_READ_ONLY_INVENTORY'],
          inventoryReport: cleanLock,
          timelineInventoryReport: null,
        }),
      );
      expect(withoutTimeline.ok).toBe(false);

      // Both clean pass Stage D preflight
      const withBothClean = evaluateDeploymentPreflight(
        makeBaseInput({
          stage: 'STAGE_D_STRICT_RULES',
          selectedRulesFile: STAGE_D_RULES_REL,
          rulesText: stageDRules,
          completedStages: ['STAGE_A_RULES', 'STAGE_B_HOSTING', 'STAGE_C_READ_ONLY_INVENTORY'],
          inventoryReport: cleanLock,
          timelineInventoryReport: cleanTimeline,
        }),
      );
      expect(withBothClean.ok).toBe(true);
    });
  });

  describe('AUD-3B11-3 Rollback state machine & strict CLI/destination guardrails', () => {
    it('enforces ROLLBACK_TO_STAGE_A before ROLLBACK_HOSTING and rejects out-of-order/duplicate history', () => {
      expect(
        evaluateDeploymentPreflight(
          makeBaseInput({
            stage: 'ROLLBACK_HOSTING',
            completedStages: ['STAGE_A_RULES', 'STAGE_B_HOSTING', 'STAGE_D_STRICT_RULES'],
            activeRulesStage: 'STAGE_A_RULES',
            selectedRulesFile: null,
            rulesText: null,
          }),
        ).ok,
      ).toBe(false);

      expect(
        evaluateDeploymentPreflight(
          makeBaseInput({
            stage: 'ROLLBACK_HOSTING',
            completedStages: [
              'STAGE_A_RULES',
              'STAGE_B_HOSTING',
              'STAGE_C_READ_ONLY_INVENTORY',
              'STAGE_D_STRICT_RULES',
              'ROLLBACK_TO_STAGE_A',
            ],
            activeRulesStage: 'ROLLBACK_TO_STAGE_A',
            selectedRulesFile: null,
            rulesText: null,
          }),
        ).ok,
      ).toBe(true);

      expect(
        evaluateDeploymentPreflight(
          makeBaseInput({
            stage: 'STAGE_B_HOSTING',
            completedStages: ['STAGE_A_RULES', 'STAGE_A_RULES'],
            selectedRulesFile: null,
            rulesText: null,
          }),
        ).ok,
      ).toBe(false);
    });

    it('rejects duplicate/unknown CLI flags, protected destinations, missing approval, and dirty trees', () => {
      expect(() => parsePreflightCliArgs(['--unknown', 'x'])).toThrow(/Unknown CLI flag/);
      expect(() =>
        parsePreflightCliArgs(['--stage', 'STAGE_A_RULES', '--stage', 'STAGE_B_HOSTING']),
      ).toThrow(/Duplicate CLI flag/);
      expect(() => parsePreflightCliArgs(['--stage'])).toThrow(/Missing value/);
      expect(() => parsePreflightCliArgs(['stray-arg'])).toThrow(/Unexpected positional/);

      const root = process.cwd();
      expect(validateEmitConfigDestination(root, 'firebase.json').ok).toBe(false);
      expect(validateEmitConfigDestination(root, '../escape.json').ok).toBe(false);
      expect(validateEmitConfigDestination(root, '.tmp/stageA.firebase.json', false, () => true).ok).toBe(false);
      expect(validateEmitConfigDestination(root, '.tmp/stageA.firebase.json', true, () => true).ok).toBe(true);

      expect(evaluateDeploymentPreflight(makeBaseInput({ operatorApproval: '' })).ok).toBe(false);
      expect(evaluateDeploymentPreflight(makeBaseInput({ gitStatusShort: ' M firebase/firestore.rules' })).ok).toBe(false);
    });
  });
});
