import { existsSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// Reference images are made only in CI on Linux (the "Update screenshots"
// workflow), so other platforms skip the comparison. In CI a state with no
// reference image fails; elsewhere its comparison is skipped and noted.
const compareScreenshots = process.platform === 'linux';
const updating = !!process.env.UPDATE_SCREENSHOTS;
const inCI = !!process.env.CI;
// A folder to save each state's image to, on any platform, to look at a
// change without a CI run. Never commit them: see CONTRIBUTING.md.
const saveTo = process.env.SAVE_SCREENSHOTS;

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
  // The build time changes with every build.
  const masked = [
    page.locator('.info--version'),
    ...mask.map((selector) => page.locator(selector)),
  ];
  if (saveTo) {
    await page.screenshot({
      path: path.join(saveTo, name),
      fullPage,
      scale,
      animations: 'disabled',
      caret: 'hide',
      mask: masked,
    });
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
  await expect(page).toHaveScreenshot(name, {
    fullPage,
    scale,
    animations: 'disabled',
    caret: 'hide',
    mask: masked,
  });
}
