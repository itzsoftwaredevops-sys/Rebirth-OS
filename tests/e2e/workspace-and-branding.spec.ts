import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '../../src/config/policies';
import { REGISTRATION_PAUSED } from '../../src/config/registration';
import { test, expect } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL || '';

test.describe('Local branding & auth regression checks', () => {
  test.skip(
    !BASE || /^https?:\/\/rebirth-os\.web\.app/i.test(BASE),
    'Local-only regression suite; set E2E_BASE_URL to a local server (e.g. http://127.0.0.1:4175).',
  );

  test.beforeEach(async ({ page }) => {
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (
        url.startsWith('http://127.0.0.1') ||
        url.startsWith('http://localhost') ||
        url.startsWith('data:') ||
        url.startsWith('blob:') ||
        url.startsWith('about:')
      ) {
        return route.continue();
      }
      return route.abort();
    });
  });

  for (const width of [320, 375, 390, 768, 1023, 1024, 1280, 1440, 1920]) {
    test(`landing page branding and assets at ${width}px width`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
      await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
      await expect(
        page.getByText(
          'We help you decide whether to repair, reuse or recycle your electronics, and track what happens next.',
        ),
      ).toBeVisible();

      await expect(
        page.getByRole('heading', { name: 'Give Resources Another Life.' }),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: REGISTRATION_PAUSED ? 'Registration status' : 'Register a Resource', exact: true }),
      ).toHaveAttribute('href', '/auth/register');
      await expect(
        page.getByRole('link', { name: 'How It Works' }).first(),
      ).toHaveAttribute('href', '/how-it-works');

      const imgs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('img')).map((img) => ({
          src: img.getAttribute('src'),
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          loading: img.getAttribute('loading'),
          widthAttr: img.getAttribute('width'),
          heightAttr: img.getAttribute('height'),
        })),
      );
      expect(imgs.length).toBeGreaterThanOrEqual(3);
      for (const img of imgs) {
        expect(img.complete, `broken image ${img.src}`).toBe(true);
        expect(img.naturalWidth, `zero width image ${img.src}`).toBeGreaterThan(0);
        expect(img.widthAttr, `missing width attr on ${img.src}`).toBeTruthy();
        expect(img.heightAttr, `missing height attr on ${img.src}`).toBeTruthy();
      }
      const hero = imgs.find((i) => i.src === '/brand/rebirth-os-cover-banner.webp');
      expect(hero?.loading).toBe('eager');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }

  test('favicons, manifest, and direct route reloads resolve cleanly', async ({ page, request }) => {
    for (const asset of [
      '/favicon.ico',
      '/favicon-16x16.png',
      '/favicon-32x32.png',
      '/apple-touch-icon.png',
      '/icon-192.png',
      '/icon-512.png',
      '/site.webmanifest',
      '/brand/rebirth-os-og.png',
      '/brand/rebirth-os-icon.webp',
      '/brand/rebirth-os-logo.webp',
      '/brand/rebirth-os-logo-compact.webp',
      '/brand/rebirth-os-cover-banner.webp',
    ]) {
      const resp = await request.get(`${BASE}${asset}`);
      expect(resp.status(), asset).toBe(200);
    }

    for (const route of ['/how-it-works', '/auth/login', '/auth/register']) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#root')).not.toBeEmpty();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#root')).not.toBeEmpty();
    }
  });

  test('login and registration policy at desktop and short mobile viewport', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE}/auth/login`, { waitUntil: 'domcontentloaded' });
    const loginPw = page.locator('#login-password');
    await expect(loginPw).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password', exact: true }).click();
    await expect(loginPw).toHaveAttribute('type', 'text');

    await page.goto(`${BASE}/auth/register`, { waitUntil: 'domcontentloaded' });
    if (REGISTRATION_PAUSED) {
      for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 420 }]) {
        await page.setViewportSize(viewport);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name: 'Registration is paused' })).toBeVisible();
        await expect(page.locator('form, input')).toHaveCount(0);
        await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/login');
        await expect(page.getByRole('link', { name: 'Reset your password' })).toHaveAttribute('href', '/auth/forgot-password');
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      }
      for (const [path, name] of [['/privacy', 'Privacy Policy'], ['/terms', 'Terms of Service']] as const) {
        await page.goto(BASE + path, { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
        await expect(page.locator('body')).not.toContainText(/draft|_PENDING|\[INSERT/i);
      }
      return;
    }
    await expect(page.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms');
    await expect(page.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    await expect(page.getByText(CURRENT_TERMS_VERSION, { exact: false }).first()).toBeVisible();
    await expect(page.getByText(CURRENT_PRIVACY_VERSION, { exact: false }).first()).toBeVisible();
    const regPw = page.locator('#reg-password');
    const regConfirm = page.locator('#reg-confirm');
    await page.getByRole('button', { name: 'Show password', exact: true }).click();
    await expect(regPw).toHaveAttribute('type', 'text');
    await expect(regConfirm).toHaveAttribute('type', 'password');

    await regPw.fill('SyntheticPass123!');
    await regConfirm.fill('SyntheticPass123! ');
    await expect(page.getByText('Passwords do not match.')).toBeVisible();

    await regConfirm.fill('SyntheticPass123!');
    await expect(page.getByText('Passwords match.')).toBeVisible();

    // Simulated mobile keyboard open height (375x420)
    await page.setViewportSize({ width: 375, height: 420 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await regConfirm.scrollIntoViewIfNeeded();
    await expect(regConfirm).toBeVisible();

    for (const [path, heading, version] of [
      ['/privacy', 'Privacy Policy', CURRENT_PRIVACY_VERSION],
      ['/terms', 'Terms of Service', CURRENT_TERMS_VERSION],
    ] as const) {
      await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      await expect(page.getByText(version, { exact: false }).first()).toBeVisible();
      const noticeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(noticeOverflow).toBeLessThanOrEqual(1);
    }
  });
});
