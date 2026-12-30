import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXPECTED_PROJECT_ID,
  evaluateDeploymentPreflight,
  loadPreflightInputsFromDisk,
  parsePreflightCliArgs,
} from './deploy-preflight-core.mjs';

let cli;
let cliParseError = null;
try {
  cli = parsePreflightCliArgs(process.argv.slice(2));
} catch (err) {
  cliParseError = err instanceof Error ? err.message : 'Invalid CLI arguments.';
  cli = {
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
}

const rootDir = process.cwd();
function runGit(cmd) {
  return execSync(cmd, { cwd: rootDir, encoding: 'utf8' }).trim();
}

const branch = runGit('git branch --show-current');
const gitStatusShort = runGit('git status --short');
const headSha = runGit('git rev-parse HEAD');
const disk = loadPreflightInputsFromDisk(rootDir, cli);

const result = evaluateDeploymentPreflight({
  cliParseError,
  stage: cli.stage,
  project: cli.project,
  baseline: cli.baseline,
  expectedCommit: cli.expectedCommit,
  headSha,
  branch,
  gitStatusShort,
  firebasercDefault: disk.firebasercDefault,
  baseFirebaseJson: disk.baseFirebaseJson,
  envLocalHasAppCheckKey: disk.envLocalHasAppCheckKey,
  distIndexExists: disk.distIndexExists,
  completedStages: cli.completedStages,
  activeRulesStage: cli.activeRulesStage,
  inventoryReport: disk.inventoryReport,
  timelineInventoryReport: disk.timelineInventoryReport,
  operatorApproval: cli.operatorApproval,
  selectedRulesFile: disk.selectedRulesFile,
  rulesText: disk.rulesText,
  emitConfigDestinationCheck: disk.emitConfigDestinationCheck,
});

console.log('\nREBIRTH OS — Stage-Aware Deployment Preflight');
console.log('=============================================');
console.log(`Selected Stage:     ${result.summary.stage}`);
console.log(`Firebase Project:   ${result.summary.project}`);
console.log(`Rules File:         ${result.summary.rulesFile}`);
console.log(`Live Baseline:      ${result.summary.baseline}`);
console.log(`Mutates Production: ${String(result.summary.mutatesProduction)}`);
console.log(`Command Guidance:   ${result.summary.deployCommand}`);
console.log(`Rollback Plan:      ${result.summary.rollbackProcedure}`);
console.log('---------------------------------------------');

for (const c of result.checks) {
  console.log(`[${c.ok ? 'PASS' : 'FAIL'}] ${c.name}: ${c.detail}`);
}

const failed = result.checks.filter((c) => !c.ok);
console.log(
  `\nDry-Run Result: ${result.ok ? 'READY FOR SPECIFIED STAGE' : 'BLOCKED (FAIL-CLOSED)'} — ${result.checks.length - failed.length}/${result.checks.length} checks passed.\n`,
);

if (result.ok && cli.emitConfigPath && result.stageConfig && disk.emitConfigDestinationCheck?.absPath) {
  fs.mkdirSync(path.dirname(disk.emitConfigDestinationCheck.absPath), { recursive: true });
  fs.writeFileSync(
    disk.emitConfigDestinationCheck.absPath,
    `${JSON.stringify(result.stageConfig, null, 2)}\n`,
    'utf8',
  );
  console.log(`Wrote deterministic stage Firebase config to: ${disk.emitConfigDestinationCheck.relPath}\n`);
}

process.exit(result.ok ? 0 : 1);
