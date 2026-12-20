import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type PageScreenshotOptions } from '@playwright/test';
import { savedScreenshotPath, savedScreenshotsFolder } from './savedScreenshots';

// Reference images are made only in CI on Linux (the "Update screenshots"
// workflow), so other platforms skip the comparison. In CI a state with no
// reference image fails; elsewhere its comparison is skipped and noted.
const compareScreenshots = process.platform === 'linux';
const updating = !!process.env.UPDATE_SCREENSHOTS;
const inCI = !!process.env.CI;
const saveTo = savedScreenshotsFolder();

// Like toHaveScreenshot, a saved image waits for the page to settle: two
// captures in a row the same.
const MAX_CAPTURES = 5;

async function settledScreenshot(page: Page, options: PageScreenshotOptions): Promise<Buffer> {
  let previous = await page.screenshot(options);
  for (let capture = 1; capture < MAX_CAPTURES; capture += 1) {
    const next = await page.screenshot(options);
    if (next.equals(previous)) return next;
    previous = next;
  }
  return previous;
}

export async function expectScreenshot(
  page: Page,
  name: string,
  mask: string[] = [],
  {
    fullPage = true,
    // 'device' keeps the page's deviceScaleFactor, for images shown at 2x.
    scale = 'css',
  }: { fullPage?: boolean; scale?: 'css' | 'device' } = {},
) {
  // The same for the saved image and the comparison.
  const options = {
    fullPage,
    scale,
    animations: 'disabled',
    caret: 'hide',
    mask: [
      // The build time changes with every build.
      page.locator('.info--version'),
      ...mask.map((selector) => page.locator(selector)),
    ],
  } satisfies PageScreenshotOptions;

  if (saveTo) {
    const file = savedScreenshotPath(saveTo, test.info().file, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, await settledScreenshot(page, options));
  }
  if (!compareScreenshots) return;
  const reference = test.info().snapshotPath(name, { kind: 'screenshot' });
  if (!updating && !existsSync(reference)) {
    if (inCI)
      throw new Error(
        `No reference image ${name}: run the Update screenshots workflow on this branch.`,
      );
    test.info().annotations.push({ type: 'no reference image', description: name });
    return;
  }
  await expect(page).toHaveScreenshot(name, options);
}
