import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { test, expect } from './external-requests';
import visualBattle from './fixtures/visualBattle';

// The redesign's screenshot and axe states, each in the light and the dark
// theme. Every state loads the same fixed battle, with animations off and the
// fonts loaded. Reference images are made only in CI on Linux (the "Update
// screenshots" workflow), so other platforms run the axe scans alone. Until a
// state has a reference image, its comparison is skipped and noted.

const compareScreenshots = process.platform === 'linux';
const updating = !!process.env.UPDATE_SCREENSHOTS;

const offlineDownload = pathToFileURL(
  path.join(__dirname, '..', 'dist-offline', 'dnd-battle-tracker.html'),
).href;

const themes = ['light', 'dark'] as const;

async function open(page: Page, url: string, colorScheme: (typeof themes)[number]) {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
  await page.addInitScript((battle) => {
    window.localStorage.setItem('battle', battle);
  }, JSON.stringify(visualBattle));
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'D&D Battle Tracker' })).toBeVisible();
  await expect(page.locator('[data-creature-id]')).toHaveCount(visualBattle.creatures.length);
  await page.evaluate(() => document.fonts.ready);
}

// Fails on serious and critical violations, colour contrast included.
async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(' ')) }));
  expect(serious).toEqual([]);
}

async function expectScreenshot(page: Page, name: string) {
  if (!compareScreenshots) return;
  const reference = test.info().snapshotPath(name, { kind: 'screenshot' });
  if (!updating && !existsSync(reference)) {
    test.info().annotations.push({ type: 'no reference image', description: name });
    return;
  }
  await expect(page).toHaveScreenshot(name, {
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    // The build time changes with every build.
    mask: [page.locator('.info--version')],
  });
}

for (const theme of themes) {
  test.describe(`${theme} theme`, () => {
    test('(4) a dialog open', async ({ page }) => {
      await open(page, '', theme);
      await page.getByRole('button', { name: 'Battle Menu' }).click();
      await page.getByRole('menuitem', { name: 'Reset battle' }).click();
      await expect(page.getByRole('alertdialog', { name: 'Confirmation' })).toBeVisible();

      await expectScreenshot(page, `dialog-${theme}.png`);
      await expectAccessible(page);
    });

    test('(5) the Info box', async ({ page }) => {
      await open(page, '', theme);
      await page.getByRole('button', { name: 'Info' }).click();
      const info = page.getByTestId('info');
      await expect(info).toBeVisible();
      await info.scrollIntoViewIfNeeded();

      await expectScreenshot(page, `info-${theme}.png`);
      await expectAccessible(page);
    });

    test("(6) the Offline Download's battle screen", async ({ page }) => {
      await open(page, offlineDownload, theme);

      await expectScreenshot(page, `offline-download-${theme}.png`);
      await expectAccessible(page);
    });
  });
}
