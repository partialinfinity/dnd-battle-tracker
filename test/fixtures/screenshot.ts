import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// Reference images are made only in CI on Linux (the "Update screenshots"
// workflow), so other platforms skip the comparison. In CI a state with no
// reference image fails; elsewhere its comparison is skipped and noted.
const compareScreenshots = process.platform === 'linux';
const updating = !!process.env.UPDATE_SCREENSHOTS;
const inCI = !!process.env.CI;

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
    // The build time changes with every build.
    mask: [page.locator('.info--version'), ...mask.map((selector) => page.locator(selector))],
  });
}
