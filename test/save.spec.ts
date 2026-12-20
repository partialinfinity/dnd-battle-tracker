import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test, expect } from './external-requests';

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
