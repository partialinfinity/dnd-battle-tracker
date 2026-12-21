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

// The create creature form gave a typed Armor Class as text, and the autosave
// kept it, so the next reload refused the whole Battle (#283).
test('A Creature added with an Armor Class survives a reload', async ({ page }) => {
  await page.goto('/');
  const opener = page.getByRole('button', { name: 'Add Creature', exact: true });
  const phone = await opener.isVisible();
  if (phone) await opener.click();
  const form = page.getByRole('form', { name: 'Add Creature' });
  await form.getByRole('combobox', { name: 'create creature form. Name (required)' }).fill('Ogre');
  await form.getByRole('spinbutton', { name: 'create creature form. AC (optional)' }).fill('20');
  await form.getByRole('button', { name: 'Add creature', exact: true }).click();
  if (phone) await page.getByRole('button', { name: 'Close Add Creature' }).click();
  await expect(page.locator('[data-creature-id]', { hasText: 'Ogre' })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('battle') ?? '{}').creatures))
    .toEqual([expect.objectContaining({ name: 'Ogre', armorClass: 20 })]);

  await page.reload();
  await expect(page.locator('[data-creature-id]', { hasText: 'Ogre' })).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
});

// An autosave that fails its check is set aside, and its error offers it as a
// file. The offer reads as a link in the message, not a button's square: on a
// desktop and on a phone.
for (const [screen, tag] of [
  ['', []],
  [' on a phone', ['@phone']],
] as const)
  test(
    `The set-aside error offers the autosave as a file${screen}`,
    { tag: [...tag] },
    async ({ page }) => {
      const damaged = JSON.stringify({ ...defaultState, round: 'one' });
      await page.addInitScript((battle) => {
        if (!sessionStorage.getItem('planted')) {
          sessionStorage.setItem('planted', 'yes');
          localStorage.setItem('battle', battle);
        }
      }, damaged);
      await page.goto('/');
      const alert = page.getByRole('alert');
      await expect(alert).toContainText('The saved battle is damaged.');

      const offer = alert.getByRole('button', { name: 'Download the set-aside battle' });
      const box = (await offer.boundingBox())!;
      const fontSize = await offer.evaluate((element) =>
        parseFloat(getComputedStyle(element).fontSize),
      );
      // One line, or two where it wraps: never a word to a line.
      expect(box.height).toBeLessThanOrEqual(fontSize * 3);
      expect(box.width).toBeGreaterThan(100);

      const download = page.waitForEvent('download');
      await offer.click();
      expect(await readFile(await (await download).path(), 'utf8')).toBe(damaged);
    },
  );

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
