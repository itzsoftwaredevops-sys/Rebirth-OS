import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const localCachedChromium =
  'C:\\Users\\HP\\AppData\\Local\\ms-playwright\\chromium-1248\\chrome-win64\\chrome.exe';

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  (fs.existsSync(localCachedChromium) ? localCachedChromium : undefined);

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 180_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'https://rebirth-os.web.app',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
});
