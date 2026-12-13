import type { Page } from '@playwright/test';
import { test, expect } from './external-requests';

// The theme setting: System follows the operating system; Light and Dark
// override it. The page background is the --bg token of the scheme in use.
const lightBackground = 'rgb(244, 239, 232)';
const darkBackground = 'rgb(22, 18, 15)';

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

async function chooseTheme(page: Page, theme: 'System' | 'Light' | 'Dark') {
  await page.getByRole('button', { name: 'Battle Menu' }).click();
  await page.getByRole('menuitemradio', { name: `${theme} theme` }).click();
}

test('On System the theme follows the operating system', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('');
  await expect.poll(() => background(page)).toBe(lightBackground);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => background(page)).toBe(darkBackground);
});

test('Light and Dark override the operating system, and stay after a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('');

  await chooseTheme(page, 'Light');
  await expect.poll(() => background(page)).toBe(lightBackground);

  await page.reload();
  await expect.poll(() => background(page)).toBe(lightBackground);

  await chooseTheme(page, 'Dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => background(page)).toBe(darkBackground);
});

test('The fonts load from the app itself', async ({ page }) => {
  await page.goto('');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() =>
    [...document.fonts]
      .filter((font) => font.status === 'loaded')
      .map((font) => font.family.replaceAll('"', '')),
  );
  expect(loaded).toEqual(expect.arrayContaining(['Fraunces', 'Source Sans 3']));
});
