import type { Page } from '@playwright/test';
import { test, expect } from './external-requests';
import { midRoundBattle } from './fixtures/visualBattle';
import { joinBattle } from './fixtures/player';

// The turn hand-off: the rail's active marker travels to the new Active
// Creature, level with its banner. Under reduced motion it jumps and fades in.

async function openMidRound(page: Page, reducedMotion: 'reduce' | 'no-preference') {
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript((saved) => {
    window.localStorage.setItem('battle', saved);
  }, JSON.stringify(midRoundBattle));
  await page.goto('');
  await expect(page.getByRole('region', { name: 'active creature Goblin #1' })).toBeVisible();
}

// What is moving the marker: the CSS properties in transition, and whether it fades.
async function markerMotion(page: Page) {
  return page.locator('.turn-rail--marker').evaluate((marker) => {
    const animations = marker.getAnimations();
    return {
      transitions: animations
        .filter((a): a is CSSTransition => 'transitionProperty' in a)
        .map((a) => a.transitionProperty),
      fades: animations.some((a) =>
        ((a.effect as KeyframeEffect | null)?.getKeyframes() ?? []).some(
          (frame) => frame.opacity !== undefined,
        ),
      ),
    };
  });
}

// How far the marker sits from the middle of the banner, vertically.
async function markerOffset(page: Page) {
  const marker = await page.locator('.turn-rail--marker').boundingBox();
  const banner = await page.locator('.turn-banner').boundingBox();
  return Math.abs(marker!.y + marker!.height / 2 - (banner!.y + banner!.height / 2));
}

test('the rail marker travels to the new Active Creature', async ({ page }) => {
  await openMidRound(page, 'no-preference');
  await expect.poll(() => markerOffset(page)).toBeLessThan(1);

  await page.getByRole('button', { name: 'Next turn' }).click();
  await expect(page.getByRole('region', { name: 'active creature Goblin #2' })).toBeVisible();

  await expect
    .poll(() => markerMotion(page), { intervals: [10] })
    .toEqual({
      transitions: ['transform'],
      fades: false,
    });
  await expect.poll(() => markerOffset(page)).toBeLessThan(1);
});

test('under reduced motion the rail marker only fades', async ({ page }) => {
  await openMidRound(page, 'reduce');

  await page.getByRole('button', { name: 'Next turn' }).click();
  await expect(page.getByRole('region', { name: 'active creature Goblin #2' })).toBeVisible();

  const motion = await markerMotion(page);
  expect(motion).toEqual({ transitions: [], fades: true });
  // Already in place: it jumped.
  expect(await markerOffset(page)).toBeLessThan(1);
  await expect(page.locator('.turn-banner')).toHaveCSS('animation-name', 'motion-fade');
});

test("the Player's rail marker travels too", async ({ page, newContext }) => {
  await openMidRound(page, 'no-preference');
  await page.getByRole('banner').getByRole('button', { name: /^Shar/ }).click();
  const popover = page.locator('#share-popover');
  await popover.getByRole('button', { name: 'Start sharing', exact: true }).click();
  const link = (await popover.getByRole('link').getAttribute('href'))!;
  await page.keyboard.press('Escape');

  const player = await (await newContext()).newPage();
  await player.goto(link);
  await joinBattle(player);
  await expect(player.locator('.turn-banner')).toBeVisible();
  await expect.poll(() => markerOffset(player)).toBeLessThan(1);

  await page.getByRole('button', { name: 'Next turn' }).click();
  await expect
    .poll(() => markerMotion(player), { intervals: [10] })
    .toEqual({ transitions: ['transform'], fades: false });
  await expect.poll(() => markerOffset(player)).toBeLessThan(1);
});
