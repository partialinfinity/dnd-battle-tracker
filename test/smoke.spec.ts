import { test, expect } from './external-requests';

// Runs against a deployed address: SMOKE_BASE_URL=<url> npm run test:smoke

test('The app loads and a Creature can be added', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('role=heading[name="D&D Battle Tracker"]')).toBeVisible();

  await page
    .getByRole('combobox', { name: 'create creature form. Name (required)' })
    .fill('goblin');
  await page.locator('role=button[name="Add creature"]').click();

  await expect(page.locator('role=button', { hasText: /^goblin$/ })).toBeVisible();
});

test('The service worker script and the webmanifest are served', async ({ page }) => {
  const serviceWorker = await page.request.get('sw.js');
  expect(serviceWorker.ok()).toBe(true);
  expect(serviceWorker.headers()['content-type']).toContain('javascript');
  expect(await serviceWorker.text()).toContain('dndbattletracker');

  const manifest = await page.request.get('dndbattletracker.webmanifest');
  expect(manifest.ok()).toBe(true);
  expect(JSON.parse(await manifest.text())).toMatchObject({
    name: 'D&D Battle Tracker',
    start_url: '/',
  });
});

test('An unknown path returns the app', async ({ page }) => {
  const response = await page.goto('an-unknown-path');
  expect(response?.status()).toBe(200);
  await expect(page.locator('role=heading[name="D&D Battle Tracker"]')).toBeVisible();
});

test('The sharing relay answers on its path', async ({ page }) => {
  // A plain request is refused: the relay answers only WebSockets.
  const response = await page.request.get(
    'parties/battles/6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40',
  );
  expect(response.status()).toBe(426);
});
