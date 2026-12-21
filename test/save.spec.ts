import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test, expect } from './external-requests';
import defaultState from './fixtures/battle';

// The download is the browser's work, which jsdom can't do. The Offline
// Download's page comes from disk, so it saves from there too.
const builds = {
  'The Hosted app': '',
  'The Offline Download': pathToFileURL(
    path.join(__dirname, '..', 'dist-offline', 'dnd-battle-tracker.html'),
  ).href,
};

for (const [build, address] of Object.entries(builds)) {
  test(`${build} saves the Battle as a file`, async ({ page }) => {
    await page.goto(address);
    await page.getByRole('button', { name: 'Battle Menu' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: 'Save battle' }).click();

    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^dnd_battle_tracker_.+\.json$/);
    expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toHaveProperty('creatures');
  });
}

// An autosave that passes its check but crashes the app, as a bug would: its
// turn points past the last Creature.
test('The error page offers the autosave as a file, then starts a new battle', async ({ page }) => {
  const crashing = JSON.stringify({ ...defaultState, round: 1, activeCreature: 99 });
  await page.addInitScript((battle) => {
    if (!sessionStorage.getItem('planted')) {
      sessionStorage.setItem('planted', 'yes');
      localStorage.setItem('battle', battle);
    }
  }, crashing);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Something went wrong!' })).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download the autosave' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^dnd_battle_tracker_autosave_.+\.json$/);
  expect(await readFile(await file.path(), 'utf8')).toBe(crashing);

  await page.getByRole('button', { name: 'Start a new battle' }).click();
  await expect(page.getByRole('heading', { name: 'Something went wrong!' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Battle Menu' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('battle:set-aside'))).toBe(crashing);
});
