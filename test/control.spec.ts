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
  const joined = page.getByRole('list', { name: 'Also joined' });
  await expect(joined.getByRole('listitem')).toHaveText(['Alice', 'Unnamed Player']);

  await alice.getByRole('button', { name: /^Alice/ }).click();
  const name = alice.getByRole('dialog', { name: 'Your name' }).getByRole('textbox');
  await name.fill('Alicia');
  await name.press('Enter');
  await expect(joined.getByRole('listitem')).toHaveText(['Alicia', 'Unnamed Player']);

  // A reload keeps the Player's identity, and doesn't ask again.
  await alice.reload();
  await expect(alice.getByRole('button', { name: /^Alicia/ })).toBeVisible();
  await expect(alice.getByRole('dialog', { name: 'Join the battle' })).toBeHidden();
  await expect(playersButton(page)).toHaveAccessibleName('Players 2');
});
