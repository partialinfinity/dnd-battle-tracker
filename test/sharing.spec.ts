import type { Page } from '@playwright/test';
import { test, expect, type NewContext } from './external-requests';
import { displayBattleId } from '../src/sharing/battleId';
import { importBattleKey, openMessage } from '../src/sharing/battleKey';
import { joinBattle } from './fixtures/player';

// A Dungeon Master and a Player, each in their own browser context, sharing a
// Battle through the local Worker's relay (wrangler dev).

const WAITING = 'Waiting for the Dungeon Master';
const STOPPED = 'This battle is no longer shared';
const UNREACHABLE = "Can't reach this battle";
const MOVED = 'Sharing moved to another tab. Resume here to take it back.';
const CHUNK_ERROR = 'Sharing could not be loaded. Check your internet connection and try again.';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

async function openDungeonMaster(page: Page) {
  await page.goto('');
  await expect(page.locator('role=heading[name="D&D Battle Tracker"]')).toBeVisible();
}

// Adds a Creature from the create row, or on a phone from the + Add Creature sheet.
async function addCreature(
  page: Page,
  name: string,
  { initiative, hp }: { initiative?: number; hp?: number } = {},
) {
  // On a phone the Share sheet covers the page: close it first.
  if (await sharePopover(page).isVisible()) await page.keyboard.press('Escape');
  const opener = page.getByRole('button', { name: 'Add Creature', exact: true });
  const folded = await opener.isVisible();
  if (folded) await opener.click();
  const form = page.getByRole('form', { name: 'Add Creature' });
  await form.getByRole('combobox', { name: 'create creature form. Name (required)' }).fill(name);
  if (initiative !== undefined)
    await form
      .getByRole('textbox', { name: 'create creature form. Initiative (optional)' })
      .fill(String(initiative));
  if (hp !== undefined)
    await form
      .getByRole('combobox', { name: 'create creature form. HP (optional)' })
      .fill(String(hp));
  await form.getByRole('button', { name: 'Add creature', exact: true }).click();
  const close = page.getByRole('button', { name: 'Close Add Creature' });
  if (await close.isVisible()) await close.click();
  await expect(creature(page, name)).toBeVisible();
}
async function selectMenuItem(page: Page, item: string) {
  await page.locator('role=button[name="Battle Menu"]').click();
  await page.locator(`role=menuitem[name="${item}"]`).click();
}

function shareButton(page: Page) {
  return page.getByRole('banner').getByRole('button', { name: /^Shar/ });
}

function sharePopover(page: Page) {
  return page.locator('#share-popover');
}

// Opens the Share popover, unless it is open already.
async function openShare(page: Page) {
  if ((await shareButton(page).getAttribute('aria-expanded')) !== 'true') {
    await shareButton(page).click();
  }
  await expect(sharePopover(page)).toBeVisible();
}

async function shareAction(page: Page, action: string) {
  await openShare(page);
  await sharePopover(page).getByRole('button', { name: action, exact: true }).click();
}

async function stopSharing(page: Page) {
  await shareAction(page, 'Stop sharing');
  await page.locator('role=alertdialog >> role=button[name="Yes"]').click();
}

// The share link, as the open Share popover shows it.
async function shownLink(page: Page) {
  await openShare(page);
  return sharePopover(page).getByRole('link');
}
// A card shows its toolbar once clicked: click the empty end of its header.
async function focusCard(page: Page, name: string) {
  const header = page
    .locator('[data-creature-id]', { hasText: name })
    .locator('.card-header--name');
  const box = (await header.boundingBox())!;
  await header.click({ position: { x: box.width - 4, y: box.height / 2 } });
}

async function creatureMenu(page: Page, name: string, button: string) {
  await focusCard(page, name);
  const toolbar = page.locator(`role=toolbar[name="${name} toolbar"]`);
  await toolbar.locator('role=button[name="More"]').click();
  await page
    .locator(`role=menu[name="${name} tool menu"] >> role=button[name="${button}"]`)
    .click();
  await toolbar.locator('role=button[name="More"]').click();
}

function creature(page: Page, name: string) {
  return page.locator('[data-creature-id]', { hasText: name });
}

// Whose turn a Player sees: the Now line's name.
function nowLine(page: Page) {
  return page.getByRole('region', { name: 'Now and up next' });
}

function playerTurn(page: Page) {
  return nowLine(page).locator('.now-line--now .now-line--name');
}

function sessionPill(page: Page) {
  return page.getByRole('banner').locator('.session-pill');
}

function currentTurn(page: Page) {
  return page.locator('role=region[name="turn"] >> role=button');
}

// Start Sharing and copy the share link, as a Dungeon Master would.
async function startSharing(page: Page) {
  await shareAction(page, 'Start sharing');
  await expect(sharePopover(page)).toContainText('Sharing started. Send Players this link.');
  await expect(shareButton(page)).toHaveAccessibleName('Sharing: Live');
  await sharePopover(page).getByRole('button', { name: 'Copy link' }).click();
  await expect(sharePopover(page).getByRole('button', { name: 'Link copied' })).toBeVisible();
  return page.evaluate(() => navigator.clipboard.readText());
}
// Every frame a Player received: the relay's own as text, the Dungeon Master's sealed.
async function joinAsPlayer(newContext: NewContext, link: string) {
  const context = await newContext();
  const page = await context.newPage();
  const frames: (string | Buffer)[] = [];
  page.on('websocket', (socket) => {
    socket.on('framereceived', ({ payload }) => frames.push(payload));
  });
  await page.goto(link);
  await joinBattle(page);
  return { page, context, frames };
}

const keyOf = (link: string) => new URLSearchParams(new URL(link).hash.slice(1)).get('key')!;

// The Dungeon Master's messages a Player received, opened with the link's Battle Key.
async function openFrames(link: string, frames: (string | Buffer)[]) {
  const key = (await importBattleKey(keyOf(link)))!;
  const sealed = frames.filter((frame): frame is Buffer => typeof frame !== 'string');
  const texts = await Promise.all(sealed.map((frame) => openMessage(key, new Uint8Array(frame))));
  return texts.map((text) => JSON.parse(text!));
}

// What the relay forwarded, as it was on the wire.
const onTheWire = (frames: (string | Buffer)[]) =>
  frames.map((frame) => (typeof frame === 'string' ? frame : frame.toString('latin1'))).join('\n');

test(
  'A Player joins from the copied link and sees updates live',
  { tag: '@phone' },
  async ({ page, newContext }) => {
    await openDungeonMaster(page);
    await addCreature(page, 'Wellby', { initiative: 20 });
    const link = await startSharing(page);
    expect(link).toMatch(/\?battle=[0-9A-Z]{52}#key=[A-Za-z0-9_-]{43}$/);

    const player = await joinAsPlayer(newContext, link);
    await expect(creature(player.page, 'Wellby')).toBeVisible();
    const battleId = displayBattleId(new URL(link).searchParams.get('battle')!);
    await expect(
      player.page.locator('role=heading', { hasText: `Player Session ${battleId}` }),
    ).toBeVisible();

    await expect(sessionPill(player.page)).toHaveText('Session: Live');
    await expect(nowLine(player.page)).toContainText("Getting ready · The battle hasn't started");

    await addCreature(page, 'Goblin', { initiative: 10 });
    await expect(creature(player.page, 'Goblin')).toBeVisible();
  },
);

test(
  'A hidden Creature never reaches the Player, even while it has the turn',
  { tag: '@phone' },
  async ({ page, newContext }) => {
    await openDungeonMaster(page);
    await addCreature(page, 'Wellby', { initiative: 20 });
    await addCreature(page, 'Ambusher', { initiative: 15 });
    await addCreature(page, 'Ogre', { initiative: 10 });
    await creatureMenu(page, 'Ambusher', 'Ambusher shown to Players');
    const link = await startSharing(page);
    const player = await joinAsPlayer(newContext, link);
    await expect(creature(player.page, 'Ogre')).toBeVisible();

    // On a phone the Share sheet covers the page.
    await page.keyboard.press('Escape');
    await page.locator('role=button[name="Start battle"]').click();
    await expect(playerTurn(player.page)).toHaveText('Wellby');
    // Up next is the next Creature the Player can see.
    await expect(nowLine(player.page)).toContainText('Up next Ogre');
    await page.locator('role=button[name="Next turn"]').click();
    await expect(currentTurn(page)).toHaveText('Ambusher');
    // The Player still sees the last visible Creature as having the turn.
    await page.waitForTimeout(1500);
    await expect(playerTurn(player.page)).toHaveText('Wellby');
    await page.locator('role=button[name="Next turn"]').click();
    await expect(playerTurn(player.page)).toHaveText('Ogre');

    await expect(creature(player.page, 'Ambusher')).toHaveCount(0);
    expect(player.frames.length).toBeGreaterThan(0);
    const opened = await openFrames(link, player.frames);
    expect(JSON.stringify(opened)).toContain('Ogre');
    expect(JSON.stringify(opened)).not.toContain('Ambusher');
  },
);

test('A Player sees the Alias, never the name behind it', async ({ page, newContext }) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  await page.getByRole('combobox', { name: 'create creature form. Name (required)' }).fill('Ghost');
  await page
    .getByRole('textbox', { name: 'create creature form. Initiative (optional)' })
    .fill('15');
  await page.getByRole('button', { name: 'More options' }).click();
  await page.getByRole('textbox', { name: /Alias \(optional\)/ }).fill('Glowing shape');
  await page.locator('role=button[name="Add creature"]').click();
  await expect(creature(page, 'Glowing shape')).toContainText('Ghost');

  const link = await startSharing(page);
  const player = await joinAsPlayer(newContext, link);
  await expect(creature(player.page, 'Glowing shape')).toBeVisible();
  await expect(player.page.getByText('Ghost')).toHaveCount(0);

  await focusCard(page, 'Ghost');
  await page.locator('role=toolbar[name="Ghost toolbar"] >> role=button[name="More"]').click();
  const alias = page.getByRole('textbox', { name: 'Alias for Ghost, what Players see' });
  await alias.fill('Cold mist');
  await alias.press('Enter');
  await expect(creature(player.page, 'Cold mist')).toBeVisible();
  await page.locator('role=button[name="Start battle"]').click();
  await page.locator('role=button[name="Next turn"]').click();
  await expect(playerTurn(player.page)).toHaveText('Cold mist');
  await expect(player.page.getByText('Ghost')).toHaveCount(0);
  expect(JSON.stringify(await openFrames(link, player.frames))).not.toContain('Ghost');
});

test(
  'Hit points reach the Player only when shown to Players',
  { tag: '@phone' },
  async ({ page, newContext }) => {
    await openDungeonMaster(page);
    await addCreature(page, 'Wellby', { initiative: 20, hp: 30 });
    await addCreature(page, 'Goblin', { initiative: 10, hp: 7 });
    await creatureMenu(page, 'Goblin', 'Goblin HP shown to Players');
    const link = await startSharing(page);
    const player = await joinAsPlayer(newContext, link);

    await expect(creature(player.page, 'Wellby').locator('text=Fine')).toBeVisible();
    await expect(creature(player.page, 'Goblin')).toBeVisible();
    await expect(creature(player.page, 'Goblin').locator('text=Fine')).toHaveCount(0);

    const goblinFrames = (await openFrames(link, player.frames))
      .flatMap((message) => message.battle?.creatures ?? [])
      .filter(({ name }) => name === 'Goblin');
    expect(goblinFrames.length).toBeGreaterThan(0);
    for (const goblin of goblinFrames) expect(goblin).not.toHaveProperty('healthPoints');
  },
);

test('Resume sends the finished scene in one step', async ({ page, newContext }) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const link = await startSharing(page);
  const player = await joinAsPlayer(newContext, link);
  await expect(creature(player.page, 'Wellby')).toBeVisible();

  await shareAction(page, 'Suspend');
  await expect(player.page.locator(`text=${WAITING}`)).toBeVisible();
  await expect(sessionPill(player.page)).toHaveText('Session: Waiting');
  // The last view stays, greyed out.
  await expect(player.page.locator('main')).toHaveClass(/player-main__stale/);
  await addCreature(page, 'Ogre', { initiative: 12 });
  await addCreature(page, 'Troll', { initiative: 11 });
  await page.waitForTimeout(1000);
  await expect(creature(player.page, 'Ogre')).toHaveCount(0);

  const framesBefore = player.frames.length;
  await shareAction(page, 'Resume');
  await expect(creature(player.page, 'Troll')).toBeVisible();
  await expect(creature(player.page, 'Ogre')).toBeVisible();
  await expect(player.page.locator(`text=${WAITING}`)).toHaveCount(0);
  await expect(sessionPill(player.page)).toHaveText('Session: Live');
  await expect(player.page.locator('main')).not.toHaveClass(/player-main__stale/);
  const battles = (await openFrames(link, player.frames.slice(framesBefore))).filter(
    ({ type }) => type === 'battle',
  );
  const names = battles[0].battle.creatures.map(({ name }: { name: string }) => name);
  expect(names).toEqual(['Wellby', 'Ogre', 'Troll']);
});

test('Stop Sharing tells a connected Player the battle is no longer shared', async ({
  page,
  newContext,
}) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const link = await startSharing(page);
  const player = await joinAsPlayer(newContext, link);
  await expect(creature(player.page, 'Wellby')).toBeVisible();

  await stopSharing(page);
  await expect(player.page.locator(`text=${STOPPED}`)).toBeVisible();
  await expect(sessionPill(player.page)).toHaveText('Session: Ended');
  await expect(creature(player.page, 'Wellby')).toBeVisible();
  await expect(player.page.locator('main')).toHaveClass(/player-main__stale/);
  await openShare(page);
  await expect(sharePopover(page).getByRole('button', { name: 'Start sharing' })).toBeVisible();
  await expect(shareButton(page)).toHaveAccessibleName('Share: Sharing Off');

  // Sharing again gives a new link.
  expect(await startSharing(page)).not.toBe(link);
});

test('The Player reconnects on the same Battle ID when the Dungeon Master reloads', async ({
  page,
  newContext,
}) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const link = await startSharing(page);
  const player = await joinAsPlayer(newContext, link);
  await expect(creature(player.page, 'Wellby')).toBeVisible();

  await page.reload();
  await expect(shareButton(page)).toHaveAccessibleName('Sharing: Live');
  await expect(await shownLink(page)).toHaveAttribute('href', link);
  await addCreature(page, 'Goblin', { initiative: 10 });
  await expect(creature(player.page, 'Goblin')).toBeVisible();
});

test('The newest Dungeon Master tab takes over, and the older one stays Suspended', async ({
  page,
  context,
  newContext,
}) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const player = await joinAsPlayer(newContext, await startSharing(page));
  await expect(creature(player.page, 'Wellby')).toBeVisible();

  const newerTab = await context.newPage();
  await openDungeonMaster(newerTab);
  await expect(page.locator(`text=${MOVED}`)).toBeVisible();
  await expect(shareButton(page)).toHaveAccessibleName('Sharing Problem: In another tab');
  // With the popover closed, the notice bar offers to resume here.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Resume here', exact: true })).toBeVisible();

  await addCreature(newerTab, 'Goblin', { initiative: 10 });
  await expect(creature(player.page, 'Goblin')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.locator(`text=${MOVED}`)).toBeVisible();
});

test('The Player keeps the last view while the Dungeon Master is away', async ({
  page,
  newContext,
}) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const player = await joinAsPlayer(newContext, await startSharing(page));
  await expect(creature(player.page, 'Wellby')).toBeVisible();

  await page.close();
  await expect(player.page.locator(`text=${WAITING}`)).toBeVisible();
  await expect(creature(player.page, 'Wellby')).toBeVisible();
});

test('A Player who cannot reach the relay for an hour is offered Retry', async ({
  page,
  newContext,
}) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const link = await startSharing(page);
  await page.close();

  const context = await newContext();
  const player = await context.newPage();
  await player.goto(link);
  await joinBattle(player);
  await expect(player.locator(`text=${WAITING}`)).toBeVisible();
  // The service worker saves the Player view, so it opens again offline.
  await player.evaluate(() => navigator.serviceWorker.ready);
  await player.reload();
  await expect(player.locator(`text=${WAITING}`)).toBeVisible();

  await context.setOffline(true);
  await player.clock.install();
  const connecting = player.waitForEvent('websocket');
  await player.reload();
  await connecting;
  await player.clock.fastForward('01:00:00');
  await expect(player.locator(`text=${UNREACHABLE}`)).toBeVisible();
  await expect(sessionPill(player)).toHaveText("Session: Can't connect");
  await expect(player.getByText('No battle to show yet.')).toBeVisible();

  await context.setOffline(false);
  await player.locator('role=button[name="Retry"]').click();
  await expect(player.locator(`text=${UNREACHABLE}`)).toHaveCount(0);
  await expect(player.locator(`text=${WAITING}`)).toBeVisible();
});

test('The Dungeon Master sees an error if the sharing code cannot be downloaded', async ({
  page,
  context,
}) => {
  await context.route(/dungeonMasterClient/, (route) => route.abort());
  await openDungeonMaster(page);
  await shareAction(page, 'Start sharing');
  await expect(page.locator(`text=${CHUNK_ERROR}`)).toBeVisible();
  await expect(shareButton(page)).toHaveAccessibleName('Share: Sharing Off');
  await openShare(page);
  await expect(sharePopover(page).getByRole('button', { name: 'Start sharing' })).toBeVisible();
});

test('The Share popover opens by itself when sharing starts, and closes on the next turn', async ({
  page,
}) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  await addCreature(page, 'Goblin', { initiative: 10 });
  await page.locator('role=button[name="Start battle"]').click();
  await startSharing(page);
  await expect(shareButton(page)).toHaveAttribute('aria-expanded', 'true');

  await page.locator('role=button[name="Next turn"]').click();
  await expect(sharePopover(page)).toHaveCount(0);
  await expect(shareButton(page)).toHaveAttribute('aria-expanded', 'false');

  // It stays shut through the round.
  await page.locator('role=button[name="Next turn"]').click();
  await page.locator('role=button[name="Next turn"]').click();
  await expect(sharePopover(page)).toHaveCount(0);
  await expect(shareButton(page)).toHaveAccessibleName('Sharing: Live');
});

test('The Share popover closes on Escape and on a click outside', async ({ page }) => {
  await openDungeonMaster(page);
  await openShare(page);
  await page.keyboard.press('Escape');
  await expect(sharePopover(page)).toHaveCount(0);
  await expect(shareButton(page)).toBeFocused();

  await openShare(page);
  await page
    .getByRole('heading', { name: 'D&D Battle Tracker' })
    .click({ position: { x: 5, y: 5 } });
  await expect(sharePopover(page)).toHaveCount(0);
});

test('A notice opens the Share popover from its text', async ({ page, context }) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  await startSharing(page);
  await page.keyboard.press('Escape');

  const newerTab = await context.newPage();
  await openDungeonMaster(newerTab);
  const notice = page.getByRole('status').filter({ hasText: MOVED });
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: MOVED }).click();
  await expect(sharePopover(page)).toContainText(MOVED);
  // While the popover is open, the bar makes way.
  await expect(notice).toHaveCount(0);
});

// A file may come from someone else, so its link is never kept (ADR 0007).
test('A Battle saved while sharing loads not shared, and shares again on a new link', async ({
  page,
  newContext,
}) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const link = await startSharing(page);
  const player = await joinAsPlayer(newContext, link);
  await expect(creature(player.page, 'Wellby')).toBeVisible();

  const download = page.waitForEvent('download');
  await selectMenuItem(page, 'Save battle');
  const savedFile = await (await download).path();
  await addCreature(page, 'Goblin', { initiative: 10 });
  await expect(creature(player.page, 'Goblin')).toBeVisible();

  await page.locator('[data-testid="load-battle"]').setInputFiles(savedFile);
  await expect(creature(page, 'Goblin')).toHaveCount(0);
  await expect(shareButton(page)).toHaveAccessibleName('Share: Sharing Off');
  // Loading published nothing: the Player still sees the Battle before the load.
  await expect(player.page.locator(`text=${WAITING}`)).toBeVisible();
  await expect(creature(player.page, 'Goblin')).toBeVisible();

  expect(await startSharing(page)).not.toBe(link);
  // The Player joined on the old link, so the new one has heard from no one.
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('banner').getByRole('button', { name: /^Players \d+$/ }),
  ).toHaveAccessibleName('Players 0');
});

test(
  'A link with no Battle ID in it says so, with nothing to retry',
  { tag: '@phone' },
  async ({ page }) => {
    await page.goto('?battle=nonsense');
    await expect(sessionPill(page)).toHaveText('Session: Bad link');
    await expect(page.getByText("This link doesn't lead to a battle")).toBeVisible();
    await expect(page.getByText('No battle to show yet.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
  },
);

test('The relay forwards only ciphertext', async ({ page, newContext }) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const link = await startSharing(page);
  const player = await joinAsPlayer(newContext, link);
  await expect(creature(player.page, 'Wellby')).toBeVisible();

  const wire = onTheWire(player.frames);
  for (const hidden of ['Wellby', 'round', keyOf(link)]) expect(wire).not.toContain(hidden);
  expect(JSON.stringify(await openFrames(link, player.frames))).toContain('Wellby');
});

test(
  'A Player with the wrong Battle Key sees nothing of the battle',
  { tag: '@phone' },
  async ({ page, newContext }) => {
    await openDungeonMaster(page);
    await addCreature(page, 'Wellby', { initiative: 20 });
    const link = await startSharing(page);
    const key = keyOf(link);
    const wrongKey = `${key[0] === 'A' ? 'B' : 'A'}${key.slice(1)}`;

    const player = await joinAsPlayer(newContext, link.replace(key, wrongKey));
    await expect(sessionPill(player.page)).toHaveText("Session: Can't read");
    await expect(player.page.getByText("Can't read this Battle — check your link")).toBeVisible();
    await expect(player.page.getByText('No battle to show yet.')).toBeVisible();
    await expect(creature(player.page, 'Wellby')).toHaveCount(0);
  },
);

test('A link from before end-to-end encryption, or without its key, is out of date', async ({
  page,
  newContext,
}) => {
  await openDungeonMaster(page);
  const link = await startSharing(page);
  const outdated = [link.replace(/#.*$/, ''), new URL('?battle=QS2W-P9G5-QWVB', link).href];
  for (const url of outdated) {
    const player = await joinAsPlayer(newContext, url);
    await expect(sessionPill(player.page)).toHaveText('Session: Old link');
    await expect(
      player.page.getByText('This link is out of date. Ask your Dungeon Master for a new one.'),
    ).toBeVisible();
    await expect(player.page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
    await expect(player.page.getByRole('button', { name: 'Copy link' })).toHaveCount(0);
  }
});

test('A Player copies the whole link to pass it on', async ({ page, newContext }) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  const link = await startSharing(page);
  await expect(sharePopover(page).getByRole('link')).toHaveText(/\?battle=[0-9A-Z-]{14}#•••$/);
  await expect(sharePopover(page)).not.toContainText(keyOf(link));

  const player = await joinAsPlayer(newContext, link);
  await expect(creature(player.page, 'Wellby')).toBeVisible();
  await expect(player.page.getByRole('banner')).not.toContainText(keyOf(link));
  await player.context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await player.page.getByRole('banner').getByRole('button', { name: 'Copy link' }).click();
  await expect(player.page.getByRole('button', { name: 'Link copied' })).toBeVisible();
  expect(await player.page.evaluate(() => navigator.clipboard.readText())).toBe(link);
});

test("A Player's menu holds the rules, About and the theme, and no Dungeon Master tools", async ({
  page,
}) => {
  await page.goto('?battle=nonsense');
  await page.getByRole('button', { name: 'Battle Menu' }).click();
  await expect(page.getByRole('menuitem', { name: 'Search rules' })).toBeVisible();
  await expect(page.getByRole('menuitemradio', { name: 'Dark theme' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /Save|Load|Reset/ })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'About D&D Battle Tracker' }).click();
  await expect(page.getByRole('dialog', { name: 'About D&D Battle Tracker' })).toBeVisible();
});

test('The Player follows the Dungeon Master stepping back a turn', async ({ page, newContext }) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Wellby', { initiative: 20 });
  await addCreature(page, 'Goblin', { initiative: 10 });
  const player = await joinAsPlayer(newContext, await startSharing(page));
  await expect(creature(player.page, 'Goblin')).toBeVisible();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Start battle' }).click();
  await page.getByRole('button', { name: 'Next turn' }).click();
  await expect(playerTurn(player.page)).toHaveText('Goblin');

  await page.getByRole('button', { name: 'Previous turn' }).click();
  await expect(currentTurn(page)).toHaveText('Wellby');
  await expect(playerTurn(player.page)).toHaveText('Wellby');

  await page.getByRole('button', { name: 'Previous turn' }).click();
  await expect(nowLine(player.page)).toContainText("Getting ready · The battle hasn't started");
});

test("A Player's share link is never kept in the app's cache, and still opens offline", async ({
  page,
  newContext,
}) => {
  await openDungeonMaster(page);
  await addCreature(page, 'Goblin');
  const link = await startSharing(page);
  const battleId = new URL(link).searchParams.get('battle')!;

  const { page: player, context } = await joinAsPlayer(newContext, link);
  await expect(creature(player, 'Goblin')).toBeVisible();
  await player.evaluate(() => navigator.serviceWorker.ready);
  // Once the worker controls the page, the link's own navigation goes through it.
  await player.reload();
  await expect(creature(player, 'Goblin')).toBeVisible();

  // Each entry's key, and the URL its stored response says it came from.
  const cached = await player.evaluate(async () => {
    const entries = await Promise.all(
      (await caches.keys()).map(async (name) => {
        const cache = await caches.open(name);
        const requests = await cache.keys();
        const responses = await Promise.all(requests.map((key) => cache.match(key)));
        return [...requests.map(({ url }) => url), ...responses.map((r) => r?.url ?? '')];
      }),
    );
    return entries.flat();
  });
  expect(cached.length).toBeGreaterThan(0);
  expect(cached.filter((url) => url.includes('key=') || url.includes(battleId))).toEqual([]);

  await context.setOffline(true);
  await player.goto(link);
  await expect(player.locator('.session-pill')).toBeVisible();
});

test('A response that is not ok is never cached', async ({ page }) => {
  await page.goto('');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  // The relay refuses a request that isn't a WebSocket.
  const status = await page.evaluate(async () => (await fetch('/parties/battles/x')).status);
  expect(status).toBeGreaterThanOrEqual(400);
  const cached = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0]);
    return !!(await cache.match('/parties/battles/x'));
  });
  expect(cached).toBe(false);
});
