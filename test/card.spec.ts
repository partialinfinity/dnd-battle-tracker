import type { Page } from '@playwright/test';
import { test, expect } from './external-requests';

// The stacked Creature card: its toolbar shows only on the Active Creature and
// on the card last clicked or reached by keyboard.

async function addCreature(page: Page, name: string, initiative: number, hp?: number) {
  await page.fill('text=Creature Name', name);
  await page.fill('text=Initiative (optional)', String(initiative));
  if (hp) await page.fill('text=HP (optional)', String(hp));
  await page.getByRole('button', { name: 'Add creature' }).click();
  await expect(page.locator('[data-creature-id]', { hasText: name })).toBeVisible();
}

const toolbar = (page: Page, name: string) =>
  page.getByRole('toolbar', { name: `${name} toolbar` });

// Clicks the empty end of a card's header, which only makes the card current.
async function clickCard(page: Page, name: string) {
  const header = page
    .locator('[data-creature-id]', { hasText: name })
    .locator('.card-header--name');
  const box = (await header.boundingBox())!;
  await header.click({ position: { x: box.width - 4, y: box.height / 2 } });
}

test('Only the Active Creature and the card in use show a toolbar', async ({ page }) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 20);
  await addCreature(page, 'Goblin', 10);
  await addCreature(page, 'Ogre', 5);
  await expect(toolbar(page, 'Wellby')).toBeHidden();
  await expect(toolbar(page, 'Goblin')).toBeHidden();

  await page.getByRole('button', { name: 'Start battle' }).click();
  await expect(toolbar(page, 'Wellby')).toBeVisible();
  await expect(toolbar(page, 'Goblin')).toBeHidden();
  await expect(toolbar(page, 'Ogre')).toBeHidden();

  await clickCard(page, 'Ogre');
  await expect(toolbar(page, 'Wellby')).toBeVisible();
  await expect(toolbar(page, 'Ogre')).toBeVisible();
  await expect(toolbar(page, 'Goblin')).toBeHidden();

  // Keyboard focus moves it too.
  await page.getByRole('checkbox', { name: 'Select Goblin' }).focus();
  await page.keyboard.press('Tab');
  await expect(toolbar(page, 'Goblin')).toBeVisible();
  await expect(toolbar(page, 'Ogre')).toBeHidden();
});

test("A click on another card isn't lost when the open toolbar above it folds", async ({
  page,
}) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 20, 30);
  await addCreature(page, 'Goblin', 10, 7);
  await clickCard(page, 'Wellby');
  await toolbar(page, 'Wellby').getByRole('button', { name: 'Conditions' }).click();
  await expect(page.getByRole('menu', { name: 'Wellby tool menu' })).toBeVisible();

  // Wellby's toolbar and menu fold once the click lands, not on mousedown, so
  // the Goblin's AC chip is still under the pointer when the button comes up.
  const goblinAc = page
    .locator('[data-creature-id]', { hasText: 'Goblin' })
    .getByRole('button', { name: /^AC / });
  await goblinAc.click();
  await expect(page.getByRole('textbox', { name: 'AC for Goblin' })).toBeFocused();
  await expect(toolbar(page, 'Goblin')).toBeVisible();
  await expect(toolbar(page, 'Wellby')).toBeHidden();
});

test('The card header wraps on a phone', { tag: '@phone' }, async ({ page }) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 20);
  const card = page.locator('[data-creature-id]', { hasText: 'Wellby' });
  const name = await card.locator('.card-header--name').boundingBox();
  const chips = await card.locator('.card-header--chips').boundingBox();
  expect(chips!.y).toBeGreaterThanOrEqual(name!.y + name!.height - 1);
});

test('The selection bar opens under the battle toolbar, pushing the page down', async ({
  page,
}) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 20);
  const card = page.locator('[data-creature-id]', { hasText: 'Wellby' });
  const before = (await card.boundingBox())!.y;
  await page.getByRole('checkbox', { name: 'Select Wellby' }).check();

  const bar = page.getByRole('toolbar', { name: 'Selected Creatures' });
  await expect(bar).toContainText('1 selected');
  const header = (await page.getByRole('banner').boundingBox())!;
  const barBox = (await bar.boundingBox())!;
  expect(Math.abs(barBox.y - (header.y + header.height))).toBeLessThanOrEqual(2);
  await expect.poll(async () => (await card.boundingBox())!.y).toBeGreaterThan(before + 20);
  // Round and Turn stay.
  await expect(page.getByRole('banner').getByRole('region', { name: 'round' })).toBeVisible();

  await bar.getByRole('button', { name: 'Unselect all' }).click();
  await expect(bar).toBeHidden();
  await expect.poll(async () => (await card.boundingBox())!.y).toBeLessThan(before + 2);
});
