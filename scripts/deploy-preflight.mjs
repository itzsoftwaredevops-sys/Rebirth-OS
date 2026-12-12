import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
let expectedCommit = null;
let allowConditional = false;

for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--commit' && args[i + 1]) {
    expectedCommit = args[i + 1].trim();
    i += 1;
  } else if (args[i] === '--allow-conditional') {
    allowConditional = true;
  }
}

const rootDir = process.cwd();
const checks = [];

function addCheck(name, ok, detail) {
  checks.push({ name, ok, detail });
}

function runGit(cmd) {
  return execSync(cmd, { cwd: rootDir, encoding: 'utf8' }).trim();
}

const branch = runGit('git branch --show-current');
addCheck('Git branch is main', branch === 'main', `branch=${branch || '(detached)'}`);

const statusShort = runGit('git status --short');
addCheck(
  'Git working tree clean',
  statusShort.length === 0,
  statusShort.length === 0 ? 'clean' : `${statusShort.split(/\r?\n/).length} dirty path(s)`,
);

const headSha = runGit('git rev-parse HEAD');
if (expectedCommit) {
  const matches = headSha === expectedCommit || headSha.startsWith(expectedCommit);
  addCheck('HEAD matches --commit', matches, `HEAD=${headSha.slice(0, 7)} expected=${expectedCommit}`);
} else {
  addCheck('HEAD commit resolved', /^[0-9a-f]{40}$/.test(headSha), `HEAD=${headSha}`);
}

const firebasercPath = path.join(rootDir, '.firebaserc');
if (fs.existsSync(firebasercPath)) {
  const firebaserc = JSON.parse(fs.readFileSync(firebasercPath, 'utf8'));
  const defaultProj = firebaserc?.projects?.default;
  addCheck('.firebaserc default project', defaultProj === 'rebirth-os', `default=${defaultProj}`);
} else {
  addCheck('.firebaserc default project', false, 'Missing .firebaserc');
}

const firebaseJsonPath = path.join(rootDir, 'firebase.json');
if (fs.existsSync(firebaseJsonPath)) {
  const firebaseJson = JSON.parse(fs.readFileSync(firebaseJsonPath, 'utf8'));
  const targetKeys = Object.keys(firebaseJson).filter((k) => k !== 'emulators');
  const onlyExpectedTargets =
    targetKeys.includes('firestore') &&
    targetKeys.includes('hosting') &&
    targetKeys.every((k) => ['firestore', 'hosting'].includes(k));
  addCheck(
    'firebase.json targets scoped (firestore + hosting)',
    onlyExpectedTargets,
    `targets=${targetKeys.join(', ')}`,
  );
} else {
  addCheck('firebase.json targets scoped (firestore + hosting)', false, 'Missing firebase.json');
}

const envLocalPath = path.join(rootDir, '.env.local');
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, 'utf8');
  const hasSiteKey = /^VITE_FIREBASE_APP_CHECK_SITE_KEY=.+/m.test(envContent);
  addCheck('.env.local App Check key present', hasSiteKey, hasSiteKey ? 'configured (masked)' : 'missing VITE_FIREBASE_APP_CHECK_SITE_KEY');
} else {
  addCheck('.env.local App Check key present', false, 'Missing .env.local');
}

const distIndexPath = path.join(rootDir, 'dist', 'index.html');
if (fs.existsSync(distIndexPath)) {
  const mtime = fs.statSync(distIndexPath).mtime.toISOString();
  addCheck('Production dist/index.html present', true, `builtUtc=${mtime}`);
} else {
  addCheck('Production dist/index.html present', false, 'Run npm run build first');
}

const gatePath = path.join(rootDir, 'docs', 'pilot', 'v1.0', 'FINAL_PRE_DEPLOYMENT_SECURITY_GATE.md');
if (fs.existsSync(gatePath)) {
  const gateText = fs.readFileSync(gatePath, 'utf8');
  const classMatch = gateText.match(/Classification:\s*`?([^`\r\n*]+)`?/i);
  const actualClassification = classMatch ? classMatch[1].trim() : '';
  const approvedA = actualClassification.startsWith('A — APPROVED FOR CONTROLLED DEPLOYMENT');
  const conditionalB = actualClassification.startsWith('B — CONDITIONALLY APPROVED');
  const ok = approvedA || (allowConditional && conditionalB);
  const label = approvedA
    ? 'A — APPROVED FOR CONTROLLED DEPLOYMENT'
    : conditionalB
      ? 'B — CONDITIONALLY APPROVED (F-01 console check pending)'
      : `UNRECOGNIZED / NOT APPROVED (${actualClassification || 'none'})`;
  addCheck('Final Security Gate readiness', ok, label);
} else {
  addCheck('Final Security Gate readiness', false, 'Missing FINAL_PRE_DEPLOYMENT_SECURITY_GATE.md');
}

console.log('\nREBIRTH OS — Deployment Preflight Check');
console.log('======================================');
for (const c of checks) {
  console.log(`[${c.ok ? 'PASS' : 'FAIL'}] ${c.name}: ${c.detail}`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\nSummary: ${checks.length - failed.length}/${checks.length} checks passed.\n`);
process.exit(failed.length === 0 ? 0 : 1);
