import type { Page } from '@playwright/test';
import { test, expect, type NewContext } from './external-requests';
import { joinBattle } from './fixtures/player';

// Control (ADR 0004): a Dungeon Master and their Players, each in their own
// browser context, through the local Worker's relay (wrangler dev).

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

async function addCreature(page: Page, name: string, initiative: number, hp?: number) {
  const form = page.getByRole('form', { name: 'Add Creature' });
  await form.getByRole('combobox', { name: 'create creature form. Name (required)' }).fill(name);
  await form
    .getByRole('textbox', { name: 'create creature form. Initiative (optional)' })
    .fill(String(initiative));
  if (hp !== undefined)
    await form
      .getByRole('combobox', { name: 'create creature form. HP (optional)' })
      .fill(String(hp));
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
  await expect(joined).toHaveText([/^Alice · .{4}$/, /^Unnamed Player · .{4}$/]);

  await alice.getByRole('button', { name: /^Alice/ }).click();
  const name = alice.getByRole('dialog', { name: 'Your name' }).getByRole('textbox');
  await name.fill('Alicia');
  await name.press('Enter');
  await expect(joined).toHaveText([/^Alicia · .{4}$/, /^Unnamed Player · .{4}$/]);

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
  await expect(
    page.getByRole('button', { name: /^Owl Controlled by Alice · .{4}$/ }),
  ).toBeVisible();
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
    .getByRole('group', { name: /^Grant Alice · .{4} Control$/ })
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
  await expect(
    page.getByRole('button', { name: /^Owl Controlled by Alice · .{4}$/ }),
  ).toBeVisible();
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
  await page.getByRole('button', { name: /^Owl Controlled by Alice · .{4}$/ }).click();
  await page.getByRole('menuitemradio', { name: /^Revoke Control/ }).click();
  await expect(card(alice, 'Owl')).toHaveCount(0);
  await expect(alice.getByRole('status', { name: 'Control' })).toHaveText(
    'The Dungeon Master took back Control of Owl',
  );
  await expect(card(alice, 'Grey shape')).toContainText('Yours');
});

test('A Controller damages their Creature, and nothing reaches it while paused or after Control ends', async ({
  page,
  newContext,
}) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 20);
  await addCreature(page, 'Wolf', 10, 11);
  const link = await startSharing(page);

  const alice = await joinAs(newContext, link, 'Alice');
  // What Alice's page sends the relay, to replay later.
  const sent: Buffer[] = [];
  let relayUrl = '';
  alice.on('websocket', (socket) => {
    relayUrl = socket.url();
    socket.on('framesent', ({ payload }) => {
      if (typeof payload !== 'string') sent.push(payload);
    });
  });
  await alice.reload();
  await expect(playersButton(page)).toHaveAccessibleName('Players 1');
  await page.getByRole('button', { name: 'Grant Control of Wolf to a Player' }).click();
  await page.getByRole('menuitemradio', { name: /^Alice/ }).click();
  const wolf = card(alice, 'Wolf');
  await expect(wolf).toContainText('Yours');

  const dmHp = card(page, 'Wolf').getByRole('img', { name: /hit points/ });
  await expect(dmHp).toHaveAccessibleName('11 of 11 hit points');
  const field = wolf.getByRole('textbox', { name: 'Damage or heal Wolf: amount or dice' });
  await field.fill('7');
  await field.press('Enter');
  await expect(dmHp).toHaveAccessibleName('4 of 11 hit points');
  await expect(wolf.getByRole('img', { name: /hit points/ })).toHaveAccessibleName(
    '4 of 11 hit points',
  );
  await expect(wolf).not.toContainText('Sending HP…');

  // Suspended: Alice's card is paused, and sends nothing.
  await page.getByRole('banner').getByRole('button', { name: /^Shar/ }).click();
  await page
    .locator('#share-popover')
    .getByRole('button', { name: 'Suspend', exact: true })
    .click();
  await page.keyboard.press('Escape');
  await expect(wolf).toContainText('Paused: the Dungeon Master is away');
  await expect(wolf.getByRole('button', { name: 'Damage Wolf' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.getByRole('banner').getByRole('button', { name: /^Shar/ }).click();
  await page.locator('#share-popover').getByRole('button', { name: 'Resume', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(wolf).not.toContainText('Paused');

  // Revoke Control, then replay Alice's last frame: nothing changes.
  await page.getByRole('button', { name: /^Wolf Controlled by Alice · .{4}$/ }).click();
  await page.getByRole('menuitemradio', { name: /^Revoke Control/ }).click();
  await expect(card(alice, 'Wolf')).not.toContainText('Yours');
  const last = [...sent.at(-1)!];
  await alice.evaluate(
    ([url, bytes]) =>
      new Promise<void>((resolve) => {
        const socket = new WebSocket(url as string, 'dnd-battle-tracker');
        socket.onopen = () => {
          socket.send(new Uint8Array(bytes as number[]));
          setTimeout(resolve, 500);
        };
      }),
    [relayUrl, last],
  );
  await page.waitForTimeout(500);
  await expect(dmHp).toHaveAccessibleName('4 of 11 hit points');
});

test('A Controller sets their initiative, re-sorting the order, and downs their Creature without touching the selection', async ({
  page,
  newContext,
}) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 15);
  await addCreature(page, 'Wolf', 10, 11);
  await addCreature(page, 'Goblin A', 5, 7);
  await addCreature(page, 'Goblin B', 4, 7);
  const link = await startSharing(page);

  const alice = await joinAs(newContext, link, 'Alice');
  await expect(playersButton(page)).toHaveAccessibleName('Players 1');
  await page.getByRole('button', { name: 'Grant Control of Wolf to a Player' }).click();
  await page.getByRole('menuitemradio', { name: /^Alice/ }).click();
  const wolf = card(alice, 'Wolf');
  await expect(wolf).toContainText('Yours');

  const order = (on: Page) =>
    on
      .locator('[data-creature-id]')
      .evaluateAll((cards) => cards.map((c) => c.getAttribute('aria-label')?.split(/[,.]/)[0]));
  await wolf.getByRole('button', { name: 'Init 10' }).click();
  await alice.keyboard.type('18');
  await alice.keyboard.press('Enter');
  await expect.poll(() => order(page)).toEqual(['Wolf', 'Wellby', 'Goblin A', 'Goblin B']);
  await expect.poll(() => order(alice)).toEqual(['Wolf', 'Wellby', 'Goblin A', 'Goblin B']);

  // The Dungeon Master has two Goblins selected; Alice downs her Wolf.
  await page.getByRole('checkbox', { name: 'Select Goblin A' }).check();
  // While some are selected, the others are rows that select.
  await page.getByRole('checkbox', { name: 'Goblin B' }).click();
  const selectionBar = page.getByRole('toolbar', { name: 'Selected Creatures' });
  await expect(selectionBar).toContainText('2 selected');
  await wolf.getByRole('button', { name: 'Hit point options' }).click();
  await wolf.getByRole('button', { name: 'Down' }).click();
  await expect(wolf.getByRole('img', { name: /hit points/ })).toHaveAccessibleName(
    '0 of 11 hit points',
  );
  await expect(page.getByRole('checkbox', { name: 'Wolf' })).toHaveClass(
    /collapsed-creature--name__dead/,
  );
  await expect(selectionBar).toContainText('2 selected');
  for (const goblin of ['Goblin A', 'Goblin B']) {
    await expect(page.getByRole('checkbox', { name: `Select ${goblin}` })).toBeChecked();
    await expect(card(page, goblin).getByRole('img', { name: /hit points/ })).toHaveAccessibleName(
      '7 of 7 hit points',
    );
  }
});

test('A Controller adds a condition to their Creature alone, which every screen shows', async ({
  page,
  newContext,
}) => {
  await page.goto('');
  await addCreature(page, 'Wolf', 10, 11);
  await addCreature(page, 'Goblin', 5, 7);
  const link = await startSharing(page);

  const alice = await joinAs(newContext, link, 'Alice');
  const bob = await joinAs(newContext, link, 'Bob');
  await expect(playersButton(page)).toHaveAccessibleName('Players 2');
  await page.getByRole('button', { name: 'Grant Control of Wolf to a Player' }).click();
  await page.getByRole('menuitemradio', { name: /^Alice/ }).click();
  const wolf = card(alice, 'Wolf');
  await expect(wolf).toContainText('Yours');

  await page.getByRole('checkbox', { name: 'Select Goblin' }).check();
  await wolf.getByRole('button', { name: 'Conditions' }).click();
  await wolf.getByRole('checkbox', { name: 'Poisoned' }).click();

  for (const screen of [alice, bob]) {
    await expect(card(screen, 'Wolf').getByRole('list', { name: 'Wolf conditions' })).toContainText(
      'Poisoned',
    );
  }
  // Selecting, the Dungeon Master sees the Wolf as a row: unselect to see its card.
  await expect(page.getByRole('toolbar', { name: 'Selected Creatures' })).toContainText(
    '1 selected',
  );
  await expect(card(page, 'Goblin').getByRole('list', { name: 'Goblin conditions' })).toHaveCount(
    0,
  );
  await page.getByRole('checkbox', { name: 'Select Goblin' }).uncheck();
  await expect(card(page, 'Wolf').getByRole('list', { name: 'Wolf conditions' })).toContainText(
    'Poisoned',
  );
});

test("A Controller marks their Creature's Reaction, which only they and the Dungeon Master see", async ({
  page,
  newContext,
}) => {
  await page.goto('');
  await addCreature(page, 'Wolf', 10, 11);
  const link = await startSharing(page);

  const alice = await joinAs(newContext, link, 'Alice');
  const bob = await joinAs(newContext, link, 'Bob');
  await expect(playersButton(page)).toHaveAccessibleName('Players 2');
  await page.getByRole('button', { name: 'Grant Control of Wolf to a Player' }).click();
  await page.getByRole('menuitemradio', { name: /^Alice/ }).click();
  await expect(card(alice, 'Wolf')).toContainText('Yours');

  await card(alice, 'Wolf').getByRole('button', { name: 'Wolf: Reaction available' }).click();
  await expect(
    card(page, 'Wolf').getByRole('button', { name: 'Wolf: Reaction used' }),
  ).toBeVisible();
  await expect(
    card(alice, 'Wolf').getByRole('button', { name: 'Wolf: Reaction used' }),
  ).toBeVisible();
  await expect(card(bob, 'Wolf').getByRole('button', { name: /Reaction/ })).toHaveCount(0);
});

test("A Controller spends a spell slot, adds a spell, removes it and puts it back, and adds a note, which the Dungeon Master's card shows", async ({
  page,
  newContext,
}) => {
  await page.goto('');
  await addCreature(page, 'Wolf', 10, 11);
  const link = await startSharing(page);

  const alice = await joinAs(newContext, link, 'Alice');
  await expect(playersButton(page)).toHaveAccessibleName('Players 1');
  await page.getByRole('button', { name: 'Grant Control of Wolf to a Player' }).click();
  await page.getByRole('menuitemradio', { name: /^Alice/ }).click();
  const wolf = card(alice, 'Wolf');
  await expect(wolf).toContainText('Yours');

  await wolf.getByRole('button', { name: 'Spells & Abilities' }).click();
  const spells = alice.getByRole('dialog', { name: 'Spells & Abilities for Wolf' });
  await spells.getByRole('tab', { name: 'Slots' }).click();
  await spells.getByRole('button', { name: 'More 2nd-level slots' }).click();
  await alice.keyboard.press('Escape');
  await expect(
    wolf.getByRole('button', { name: '2nd-level slot 1 of 1, available' }),
  ).toBeVisible();
  await wolf.getByRole('button', { name: '2nd-level slot 1 of 1, available' }).click();
  await expect(
    card(page, 'Wolf').getByRole('button', { name: '2nd-level slot 1 of 1, spent' }),
  ).toBeVisible();

  // A homebrew 1/day spell, from the dialog's Limited tab, which stays open.
  await wolf.getByRole('button', { name: 'Spells & Abilities' }).click();
  await spells.getByRole('tab', { name: 'Limited' }).click();
  await spells.getByRole('combobox', { name: 'Spell' }).fill('Bless');
  await spells.getByRole('button', { name: 'Add' }).click();
  await expect(
    card(page, 'Wolf').getByRole('button', { name: 'Bless use 1 of 1, available' }),
  ).toBeVisible();
  await spells.getByRole('button', { name: 'Close' }).click();

  // Faster than anyone at the table: past 5 intents a second, the relay closes the socket.
  await alice.waitForTimeout(1000);
  await wolf.getByRole('button', { name: 'Bless details' }).click();
  await alice
    .getByRole('dialog', { name: 'Bless' })
    .getByRole('button', { name: 'Remove' })
    .click();
  await expect(card(page, 'Wolf').getByRole('button', { name: 'Use Bless' })).toHaveCount(0);
  await wolf
    .getByRole('status', { name: 'Last spell change' })
    .getByRole('button', { name: 'Undo' })
    .click();
  await expect(card(page, 'Wolf').getByRole('button', { name: 'Use Bless' })).toBeVisible();
  // Faster than anyone at the table: past 5 intents a second, the relay closes the socket.
  await alice.waitForTimeout(1000);
  await wolf.getByRole('button', { name: 'Notes' }).click();
  await wolf.getByRole('combobox', { name: 'add note for Wolf' }).fill('Hunter’s Mark on Goblin 2');
  await wolf.getByRole('button', { name: 'Add Note' }).click();
  await expect(card(page, 'Wolf')).toContainText('Hunter’s Mark on Goblin 2');
});

test('A Controller releases Control, and the Dungeon Master gives it back', async ({
  page,
  newContext,
}) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 15);
  await addCreature(page, 'Wolf', 10, 11);
  const link = await startSharing(page);

  const alice = await joinAs(newContext, link, 'Alice');
  await expect(playersButton(page)).toHaveAccessibleName('Players 1');
  await page.getByRole('button', { name: 'Grant Control of Wolf to a Player' }).click();
  await page.getByRole('menuitemradio', { name: /^Alice/ }).click();
  const wolf = card(alice, 'Wolf');
  await expect(wolf).toContainText('Yours');

  await wolf.getByRole('button', { name: 'More' }).click();
  await wolf.getByRole('button', { name: 'Release Control…' }).click();
  await expect(wolf.getByRole('group', { name: 'Release Control of Wolf?' })).toContainText(
    "You can't undo this: only the Dungeon Master can give it back",
  );
  await wolf.getByRole('button', { name: 'Release Control', exact: true }).click();
  await expect(card(alice, 'Wolf')).not.toContainText('Yours');
  await expect(alice.getByRole('status', { name: 'Control' })).toHaveText(
    'You released Control of Wolf',
  );

  const released = () =>
    card(page, 'Wolf').getByRole('status').filter({ hasText: 'released Control' });
  const ribbon = released();
  await expect(ribbon).toContainText('Alice released Control');
  await expect(playersButton(page)).toHaveAccessibleName('Players 1');
  await ribbon.getByRole('button', { name: 'Give back Control of Wolf to Alice' }).click();
  await expect(card(alice, 'Wolf')).toContainText('Yours');
  await expect(
    page.getByRole('button', { name: /^Wolf Controlled by Alice · .{4}$/ }),
  ).toBeVisible();
  await expect(released()).toHaveCount(0);

  // Released again: the ribbon stays until the next turn.
  await card(alice, 'Wolf').getByRole('button', { name: 'More' }).click();
  await card(alice, 'Wolf').getByRole('button', { name: 'Release Control…' }).click();
  await card(alice, 'Wolf').getByRole('button', { name: 'Release Control', exact: true }).click();
  await expect(released()).toContainText('Alice released Control');
  await page.getByRole('button', { name: 'Start battle' }).click();
  await expect(released()).toHaveCount(0);
});
