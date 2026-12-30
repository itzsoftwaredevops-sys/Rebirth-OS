export const EXPECTED_PROJECT_ID: string;
export const EXPECTED_LIVE_BASELINE_SHORT: string;
export const EXPECTED_LIVE_BASELINE_FULL: string;
export const STAGE_A_RULES_REL: string;
export const STAGE_D_RULES_REL: string;
export const RULES_STAGE_MANIFEST_REL: string;
export const LOCK_INVENTORY_SCHEMA_VERSION: string;
export const TIMELINE_INVENTORY_SCHEMA_VERSION: string;

export function normalizeRulesLineEndings(rulesText: string): string;
export function computeRulesArtifactSha256(rulesText: string): string;
export function loadRulesStageManifest(rootDir?: string): Record<string, unknown>;
export function identifyRulesArtifactStage(
  rulesText: string,
  manifest?: Record<string, unknown>,
): {
  stage: 'STAGE_A' | 'STAGE_D' | 'UNKNOWN';
  sha256: string | null;
  matchedPath: string | null;
  trustedReleaseReference: string | null;
};
export function detectRulesStageMarkers(rulesText: string): {
  sha256: string | null;
  artifactStage: 'STAGE_A' | 'STAGE_D' | 'UNKNOWN';
  matchedPath: string | null;
  isStageA: boolean;
  isStageD: boolean;
};

export interface StageFirebaseConfig extends Record<string, unknown> {
  firestore?: {
    rules?: string;
    indexes?: string;
    [key: string]: unknown;
  };
}

export function generateStageFirebaseConfig(
  baseFirebaseJson: Record<string, unknown>,
  stageId: string,
): StageFirebaseConfig;

export function validateInventoryReportForPreflight(
  raw: unknown,
  options?: {
    expectedProject?: string;
    expectedRelease?: string;
    nowMs?: number;
    maxAgeHours?: number;
  },
): {
  valid: boolean;
  errors: string[];
  normalized: Record<string, unknown> | null;
};

export function validateTimelineInventoryReportForPreflight(
  raw: unknown,
  options?: {
    expectedProject?: string;
    expectedRelease?: string;
    nowMs?: number;
    maxAgeHours?: number;
  },
): {
  valid: boolean;
  errors: string[];
  normalized: Record<string, unknown> | null;
};

export function validateStageSequence(
  completedStagesInput: unknown,
  targetStageId: string,
  activeRulesStageInput: string | null,
): {
  ok: boolean;
  errors: string[];
  derivedActiveRulesStage: string | null;
};

export function parsePreflightCliArgs(argv: string[]): {
  stage: string | null;
  project: string;
  baseline: string | null;
  expectedCommit: string | null;
  completedStages: string[];
  activeRulesStage: string | null;
  inventoryReportPath: string | null;
  timelineInventoryReportPath: string | null;
  operatorApproval: string | null;
  selectedRulesFile: string | null;
  emitConfigPath: string | null;
  allowOverwriteGenerated: boolean;
};

export function validateEmitConfigDestination(
  rootDir: string,
  emitConfigPath: string,
  allowOverwrite?: boolean,
  fileExistsFn?: (p: string) => boolean,
): {
  ok: boolean;
  error: string | null;
  absPath: string | null;
  relPath?: string;
};

export function evaluateDeploymentPreflight(input: Record<string, unknown>): {
  ok: boolean;
  stage: Record<string, unknown> | null;
  summary: {
    stage: string;
    project: string;
    rulesFile: string;
    baseline: string;
    mutatesProduction: boolean;
    deployCommand: string;
    rollbackProcedure: string;
  };
  checks: Array<{ name: string; ok: boolean; detail: string }>;
  stageConfig: Record<string, unknown> | null;
};
