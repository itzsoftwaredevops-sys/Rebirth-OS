import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Test-only fixtures. Current working tree is open self-registration; closed control loads bd05af5.
export const registrationModes = [
  { label: 'open candidate', paused: false },
  { label: 'bd05af5 closed control', paused: true },
];

const closedBaseline = 'bd05af5399c664caa6c3f337410c6a4f23815bd7';
const pins = {
  A: {
    file: 'docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand',
    open: '5fbd59716afaac8e58949a367742f3e02bff722b78be0fc22aca4f2590a559fb',
    closed: '5c8cf6f26f31629888bbba151dd1ac7b7820997797c8598de0cb4016f758b60b',
  },
  D: {
    file: 'firebase/firestore.rules',
    open: '081afbfd7f85b9d210290f14b1bdf992c38c099fcc6c8ebb34ed2b9275effb26',
    closed: '3c7af786ef9904a65dfce2534f0fe7f2da20dae429a5685263497427a9d67137',
  },
};

export function registrationRules(stage: 'A' | 'D', paused: boolean): string {
  const pin = pins[stage];
  const raw = paused
    ? execFileSync('git', ['show', closedBaseline + ':' + pin.file], { encoding: 'utf8' })
    : readFileSync(pin.file, 'utf8');
  const text = raw.replace(/\r\n?/g, '\n');
  if (createHash('sha256').update(text).digest('hex') !== (paused ? pin.closed : pin.open)) {
    throw new Error('Unexpected Rules bytes for Stage ' + stage + ' in the registration matrix.');
  }
  return text;
}
