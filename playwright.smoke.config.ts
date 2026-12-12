import type { PlaywrightTestConfig } from '@playwright/test';
import { devices } from '@playwright/test';

// The smoke spec checks the service worker's network requests.
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';

// Smoke test of a deployed address, e.g. a PR preview or production.
const baseURL = process.env.SMOKE_BASE_URL;
if (!baseURL) throw new Error('Set SMOKE_BASE_URL to the deployed address to smoke test');

const config: PlaywrightTestConfig = {
  testDir: './test',
  testMatch: 'smoke.spec.js',
  timeout: 30 * 1000,
  expect: { timeout: 10000 },
  forbidOnly: !!process.env.CI,
  // A fresh deploy can take a moment to reach every edge.
  retries: 2,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'line',
  use: {
    baseURL: baseURL.endsWith('/') ? baseURL : `${baseURL}/`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
};

export default config;
