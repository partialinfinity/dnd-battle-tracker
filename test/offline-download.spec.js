const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test, expect } = require('./external-requests');

// Opens the Offline Download from disk, as a Dungeon Master would.
// Build it first: npm run build:offline
const offlineDownload = pathToFileURL(
  path.join(__dirname, '..', 'dist-offline', 'dnd-battle-tracker.html'),
).href;

test('The Offline Download opens from disk and a Creature can be added', async ({ page }) => {
  await page.goto(offlineDownload);
  await expect(page.locator('role=heading[name="D&D Battle Tracker"]')).toBeVisible();

  await page.fill('text=Creature Name', 'goblin');
  await page.locator('role=button[name="Add creature"]').click();

  await expect(page.locator('role=button', { hasText: /^goblin$/ })).toBeVisible();
});

test('The Offline Download offers no sharing and points to the hosted app', async ({ page }) => {
  await page.goto(offlineDownload);
  await page.locator('role=button[name="Battle Menu"]').click();

  await expect(page.locator('role=menuitem[name="Save battle"]')).toBeVisible();
  await expect(page.locator('role=menuitem[name="Share battle"]')).toHaveCount(0);
  await expect(
    page.locator('role=menuitem', { hasText: /^Sharing is available at / }),
  ).toBeVisible();
});

test('The Dungeon Master Tips work in the Offline Download', async ({ page }) => {
  await page.goto(offlineDownload);
  await page.locator('role=button[name="DM Tips"]').click();

  await expect(page.locator('role=heading[name="Dungeon Master Tips"]')).toBeVisible();
  await expect(page.locator('text=This page is not available right now')).toHaveCount(0);
});
