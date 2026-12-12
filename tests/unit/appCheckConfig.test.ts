import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getFirebaseEnvConfig } from '@/config/env';

describe('Firebase App Check configuration & CSP', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults appCheckSiteKey to null and disables debug mode when env is unset', () => {
    vi.stubEnv('VITE_FIREBASE_APP_CHECK_SITE_KEY', '');
    vi.stubEnv('VITE_APP_CHECK_DEBUG_TOKEN', '');
    const cfg = getFirebaseEnvConfig();
    expect(cfg.appCheckSiteKey).toBeNull();
    expect(cfg.enableAppCheckDebug).toBe(false);
  });

  it('reads trimmed appCheckSiteKey when configured via environment', () => {
    vi.stubEnv('VITE_FIREBASE_APP_CHECK_SITE_KEY', '  6LeTestSiteKey123  ');
    const cfg = getFirebaseEnvConfig();
    expect(cfg.appCheckSiteKey).toBe('6LeTestSiteKey123');
  });

  it('uses ReCaptchaEnterpriseProvider and guards debug token strictly behind import.meta.env.DEV', () => {
    const clientSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/infrastructure/firebase/client.ts'),
      'utf8',
    );
    expect(clientSource).toContain('initializeAppCheck');
    expect(clientSource).toContain('ReCaptchaEnterpriseProvider');
    expect(clientSource).toContain('if (import.meta.env.DEV && config.enableAppCheckDebug)');
  });

  it('allows Google reCAPTCHA origins in firebase.json CSP without weakening frame-ancestors or object-src', () => {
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
