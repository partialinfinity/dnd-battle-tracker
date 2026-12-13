import type { Page } from '@playwright/test';
import { test, expect, type NewContext } from './external-requests';
import { joinBattle } from './fixtures/player';

// Control (ADR 0004): a Dungeon Master and their Players, each in their own
// browser context, through the local Worker's relay (wrangler dev).

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

async function addCreature(page: Page, name: string, initiative: number) {
  const form = page.getByRole('form', { name: 'Add Creature' });
  await form.getByRole('combobox', { name: 'create creature form. Name (required)' }).fill(name);
  await form
    .getByRole('textbox', { name: 'create creature form. Initiative (optional)' })
    .fill(String(initiative));
  await form.getByRole('button', { name: 'Add creature', exact: true }).click();
}

async function startSharing(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: /^Shar/ }).click();
  const popover = page.locator('#share-popover');
  await popover.getByRole('button', { name: 'Start sharing', exact: true }).click();
  const link = (await popover.getByRole('link').getAttribute('href'))!;
  await page.keyboard.press('Escape');
  return link;
}

async function joinAs(newContext: NewContext, link: string, displayName = '') {
  const page = await (await newContext()).newPage();
  await page.goto(link);
  await joinBattle(page, displayName);
  return page;
}

const playersButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /^Players \d+$/ });

test('The Dungeon Master sees the Players who join, by the names they choose', async ({
  page,
  newContext,
}) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 20);
  const link = await startSharing(page);

  const alice = await joinAs(newContext, link, 'Alice');
  await joinAs(newContext, link);
  await expect(playersButton(page)).toHaveAccessibleName('Players 2');
  await playersButton(page).click();
  const joined = page.getByRole('list', { name: 'Also joined' }).getByTestId('player-name');
  await expect(joined).toHaveText(['Alice', 'Unnamed Player']);

  await alice.getByRole('button', { name: /^Alice/ }).click();
  const name = alice.getByRole('dialog', { name: 'Your name' }).getByRole('textbox');
  await name.fill('Alicia');
  await name.press('Enter');
  await expect(joined).toHaveText(['Alicia', 'Unnamed Player']);

  // A reload keeps the Player's identity, and doesn't ask again.
  await alice.reload();
  await expect(alice.getByRole('button', { name: /^Alicia/ })).toBeVisible();
  await expect(alice.getByRole('dialog', { name: 'Join the battle' })).toBeHidden();
  await expect(playersButton(page)).toHaveAccessibleName('Players 2');
});

const card = (page: Page, name: string) => page.locator('[data-creature-id]', { hasText: name });

// Focuses a card and opens its toolbar's More menu.
async function openMenu(page: Page, name: string) {
  const header = card(page, name).locator('.card-header--name');
  const box = (await header.boundingBox())!;
  await header.click({ position: { x: box.width - 4, y: box.height / 2 } });
  await page
    .getByRole('toolbar', { name: `${name} toolbar` })
    .getByRole('button', { name: 'More' })
    .click();
}
test('The Dungeon Master grants Control, and the Controller sees their Creatures in full', async ({
  page,
  newContext,
}) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 20);
  await addCreature(page, 'Owl', 15);
  await addCreature(page, 'Wolf', 10);
  await openMenu(page, 'Owl');
  await page
    .getByRole('menu', { name: 'Owl tool menu' })
    .getByRole('button', { name: 'Owl shown to Players' })
    .click();
  await openMenu(page, 'Wolf');
  const alias = page.getByRole('textbox', { name: 'Alias for Wolf, what Players see' });
  await alias.fill('Grey shape');
  await alias.press('Enter');
  const link = await startSharing(page);

  const alice = await joinAs(newContext, link, 'Alice');
  const bob = await joinAs(newContext, link, 'Bob');
  await expect(playersButton(page)).toHaveAccessibleName('Players 2');

  // From the card's pill: the hidden Owl.
  await page.getByRole('button', { name: 'Grant Control of Owl to a Player' }).click();
  await page
    .getByRole('menu', { name: 'Who Controls Owl?' })
    .getByRole('menuitemradio', { name: /^Alice/ })
    .click();
  await expect(page.getByRole('button', { name: 'Owl Controlled by Alice' })).toBeVisible();
  await expect(alice.getByRole('status', { name: 'Control' })).toHaveText(
    'The Dungeon Master gave you Control of Owl',
  );

  // From the Players panel: the Wolf, behind its Alias.
  await playersButton(page).click();
  // Alice already Controls the Owl, so she's listed as a Controller.
  const controllers = page.getByRole('list', { name: 'Controllers' });
  await controllers
    .getByRole('listitem')
    .filter({ hasText: 'Alice' })
    .getByRole('button', { name: 'Grant Control…' })
    .click();
  await page
    .getByRole('group', { name: 'Grant Alice Control' })
    .getByRole('checkbox', { name: /^Wolf/ })
    .check();
  await expect(controllers.getByRole('button', { name: /^Revoke Control of/ })).toHaveCount(2);
  await page.keyboard.press('Escape');

  const owl = card(alice, 'Owl');
  await expect(owl).toContainText('Yours');
  await expect(owl).toContainText('Hidden from others');
  await expect(card(alice, 'Grey shape')).toContainText('Yours');
  await expect(alice.getByText('Wolf')).toHaveCount(0);
  // Nobody else sees the hidden Owl.
  await expect(card(bob, 'Grey shape')).toBeVisible();
  await expect(card(bob, 'Owl')).toHaveCount(0);

  // A reload keeps Control, without a notice.
  await alice.reload();
  await expect(card(alice, 'Owl')).toContainText('Yours');
  await expect(alice.getByRole('status', { name: 'Control' })).toHaveText('');

  // So does the Dungeon Master's: their autosave keeps who Controls what.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Owl Controlled by Alice' })).toBeVisible();
  await page.getByRole('button', { name: 'Start battle' }).click();
  await page.getByRole('button', { name: 'Next turn' }).click();
  // Only the Controller sees the hidden Owl take its turn.
  const nowName = (player: Page) =>
    player
      .getByRole('region', { name: 'Now and up next' })
      .locator('.now-line--now .now-line--name');
  await expect(nowName(alice)).toHaveText('Owl');
  await expect(nowName(bob)).toHaveText('Wellby');

  // Revoking asks nothing.
  await page.getByRole('button', { name: 'Owl Controlled by Alice' }).click();
  await page.getByRole('menuitemradio', { name: /^Revoke Control/ }).click();
  await expect(card(alice, 'Owl')).toHaveCount(0);
  await expect(alice.getByRole('status', { name: 'Control' })).toHaveText(
    'The Dungeon Master took back Control of Owl',
  );
  await expect(card(alice, 'Grey shape')).toContainText('Yours');
});
