import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test, expect } from './external-requests';

// Opens the Offline Download from disk, as a Dungeon Master would.
// Build it first: npm run build:offline
const offlineDownload = pathToFileURL(
  path.join(__dirname, '..', 'dist-offline', 'dnd-battle-tracker.html'),
).href;

test('The Offline Download opens from disk and a Creature can be added', async ({ page }) => {
  await page.goto(offlineDownload);
  await expect(page.locator('role=heading[name="D&D Battle Tracker"]')).toBeVisible();

  await page
    .getByRole('combobox', { name: 'create creature form. Name (required)' })
    .fill('goblin');
  await page.locator('role=button[name="Add creature"]').click();

  await expect(page.locator('role=button', { hasText: /^goblin$/ })).toBeVisible();
});

// Every file:// page in a Chromium or WebKit profile shares one localStorage,
// so anything autosaved here could be read by any local HTML file (ADR 0007).
test('The Offline Download autosaves no link or Control from a loaded Battle file', async ({
  page,
}) => {
  await page.goto(offlineDownload);
  await page
    .getByRole('combobox', { name: 'create creature form. Name (required)' })
    .fill('goblin');
  await page.locator('role=button[name="Add creature"]').click();
  const autosave = () => page.evaluate(() => localStorage.getItem('battle') ?? '');
  await expect.poll(autosave).toContain('goblin');
  // The autosave is a Battle file in the current save format.
  const saved = JSON.parse(await autosave());
  const battleId = '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40';
  const secret = 'ab'.repeat(32);
  const shared = {
    ...saved,
    creatures: [{ ...saved.creatures[0], name: 'hobgoblin', controllerId: 'MALLORY' }],
    battleId,
    battleSecret: secret,
    sharing: 'sharing',
    controllers: { MALLORY: { displayName: 'Mallory', highWaterMark: 0 } },
  };

  await page.locator('[data-testid="load-battle"]').setInputFiles({
    name: 'shared.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(shared)),
  });
  await expect(page.locator('role=button', { hasText: /^hobgoblin$/ })).toBeVisible();

  await expect.poll(autosave).toContain('hobgoblin');
  const autosaved = await autosave();
  expect(autosaved).not.toContain(secret);
  expect(autosaved).not.toContain(battleId);
  expect(autosaved).not.toContain('MALLORY');
  expect(JSON.parse(autosaved).sharing).toBe('notShared');
});

test('The Offline Download offers no sharing and points to the hosted app', async ({ page }) => {
  await page.goto(offlineDownload);
  await page.locator('role=button[name="Battle Menu"]').click();
  await expect(page.locator('role=menuitem[name="Save battle"]')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /sharing/i })).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Share: Sharing Off in the Offline Download' }).click();
  const popover = page.getByRole('dialog', { name: 'Share with Players' });
  await expect(popover).toContainText("The Offline Download can't share a Battle");
  // HOSTED_URL, or wrangler dev's address for a build without it (vite.config.mts).
  await expect(popover.getByRole('link')).toHaveAttribute('href', /^https?:\/\/[^/]+/);
  await expect(popover.getByRole('button', { name: 'Start sharing' })).toHaveCount(0);
});
