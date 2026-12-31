import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Test-only fixtures. Never load baseline bytes as a fallback for the release candidate.
export const registrationModes = [
  { label: 'c62118f open control', paused: false },
  { label: 'closed candidate', paused: true },
];

const baseline = 'c62118f21d2bc0cb3c6fa0016cfa7e39ee98e420';
const pins = {
  A: {
    file: 'docs/pilot/v1.0/phase-3/rollout/firestore.rules.stageA-expand',
    original: '3d78cd5c590b0b6e74e0303b2c85f920dfd193107658f6d761a0db5d137dc39a',
    closed: '5c8cf6f26f31629888bbba151dd1ac7b7820997797c8598de0cb4016f758b60b',
  },
  D: {
    file: 'firebase/firestore.rules',
    original: 'c9f3c76d1f1bbd9da690e6daef7e414b2559ad9ed286a9b7c7d713ef33c7dfde',
    closed: '3c7af786ef9904a65dfce2534f0fe7f2da20dae429a5685263497427a9d67137',
  },
};

export function registrationRules(stage: 'A' | 'D', paused: boolean): string {
  const pin = pins[stage];
  const raw = paused
    ? readFileSync(pin.file, 'utf8')
    : execFileSync('git', ['show', baseline + ':' + pin.file], { encoding: 'utf8' });
  const text = raw.replace(/\r\n?/g, '\n');
  if (createHash('sha256').update(text).digest('hex') !== (paused ? pin.closed : pin.original)) {
    throw new Error('Unexpected Rules bytes for Stage ' + stage + ' in the registration matrix.');
  }
  return text;
}
