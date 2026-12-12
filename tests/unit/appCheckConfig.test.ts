import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getFirebaseEnvConfig } from '@/config/env';

describe('Firebase App Check configuration & CSP', () => {
  it('defaults appCheckSiteKey to null and disables debug mode in non-explicit envs', () => {
    const cfg = getFirebaseEnvConfig();
    expect(cfg.appCheckSiteKey).toBeNull();
    expect(cfg.enableAppCheckDebug).toBe(false);
  });

  it('guards debug token assignment strictly behind import.meta.env.DEV', () => {
    const clientSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/infrastructure/firebase/client.ts'),
      'utf8',
    );
    expect(clientSource).toContain('initializeAppCheck');
    expect(clientSource).toContain('ReCaptchaV3Provider');
    expect(clientSource).toContain('if (import.meta.env.DEV && config.enableAppCheckDebug)');
  });

  it('allows standard reCAPTCHA v3 origins in firebase.json CSP without weakening frame-ancestors or object-src', () => {
    const firebaseJson = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8'),
    ) as {
      hosting: { headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }> };
    };
    const allHeaders = firebaseJson.hosting.headers.find((h) => h.source === '**')?.headers ?? [];
    const csp = allHeaders.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';

    expect(csp).toContain('https://www.google.com/recaptcha/');
    expect(csp).toContain('https://www.gstatic.com/recaptcha/');
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
