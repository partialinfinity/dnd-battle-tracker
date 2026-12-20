import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { devices, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type NewContext } from './external-requests';
import visualBattle, { midRoundBattle, roundZeroBattle } from './fixtures/visualBattle';
import { joinBattle } from './fixtures/player';

// The redesign's screenshot and axe states, each in the light and the dark
// theme. Every state loads the same fixed battle, with animations off and the
// fonts loaded. Reference images are made only in CI on Linux (the "Update
// screenshots" workflow), so other platforms run the axe scans alone. In CI a
// state with no reference image fails; elsewhere its comparison is skipped and noted.

const compareScreenshots = process.platform === 'linux';
const updating = !!process.env.UPDATE_SCREENSHOTS;
const inCI = !!process.env.CI;

const offlineDownload = pathToFileURL(
  path.join(__dirname, '..', 'dist-offline', 'dnd-battle-tracker.html'),
).href;

const themes = ['light', 'dark'] as const;

// The Battle a Share popover state shows, being shared but Suspended.
const sharedBattle = {
  battleId: '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40',
  battleSecret: '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
  sharing: 'suspended',
};

async function open(
  page: Page,
  url: string,
  colorScheme: (typeof themes)[number],
  { keepBattle = false, battle = visualBattle } = {},
) {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
  if (!keepBattle) {
    await page.addInitScript((saved) => {
      window.localStorage.setItem('battle', saved);
    }, JSON.stringify(battle));
  }
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'D&D Battle Tracker' })).toBeVisible();
  // Every Creature's row: a card, or a compact row beside a selection.
  await expect(page.locator('.creature-scroll-effect')).toHaveCount(battle.creatures.length);
  await page.evaluate(() => document.fonts.ready);
}

// Fails on serious and critical violations, colour contrast included.
async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(' ')) }));
  expect(serious).toEqual([]);
}

async function expectScreenshot(
  page: Page,
  name: string,
  mask: string[] = [],
  { fullPage = true } = {},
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
    animations: 'disabled',
    caret: 'hide',
    // The build time changes with every build.
    mask: [page.locator('.info--version'), ...mask.map((selector) => page.locator(selector))],
  });
}

// The mid-round battle's Player Session: the Dungeon Master starts sharing it
// and a Player joins from the link, in a context of their own.
async function joinPlayerSession(
  page: Page,
  newContext: NewContext,
  colorScheme: (typeof themes)[number],
  device = {},
) {
  await open(page, '', colorScheme, { battle: midRoundBattle });
  await page.getByRole('banner').getByRole('button', { name: /^Shar/ }).click();
  const popover = page.locator('#share-popover');
  await popover.getByRole('button', { name: 'Start sharing', exact: true }).click();
  const link = (await popover.getByRole('link').getAttribute('href'))!;
  await page.keyboard.press('Escape');

  const context = await newContext({ ...device, colorScheme, reducedMotion: 'reduce' });
  const player = await context.newPage();
  await player.goto(link);
  await joinBattle(player);
  const shown = midRoundBattle.creatures.filter(({ shownToPlayers }) => shownToPlayers).length;
  await expect(player.locator('[data-creature-id]')).toHaveCount(shown);
  await player.evaluate(() => document.fonts.ready);
  return player;
}

// Each sharing gets a new Battle ID.
const BATTLE_ID = ['.player-toolbar--session'];
for (const theme of themes) {
  test.describe(`${theme} theme`, () => {
    test('(1) a battle in round 0, entering initiative', async ({ page }) => {
      await open(page, '', theme, { battle: roundZeroBattle });
      await expect(page.getByRole('group', { name: 'Initiative' })).toContainText('3 of 5 set');
      await expect(page.getByRole('button', { name: 'Start (2 missing)' })).toBeVisible();
      await expect(page.getByRole('form', { name: 'Add Creature' })).toBeVisible();

      await expectScreenshot(page, `round-0-${theme}.png`);
      await expectAccessible(page);
    });

    test('(2) a battle mid-round', async ({ page }) => {
      // The Goblins selected: the selection bar is open. Goblin #1 casts spells.
      const spellcasting = {
        totalSpellSlots: { '1st': 4, '2nd': 2 },
        usedSpellSlots: { '1st': 1 },
        spellsAndAbilities: [
          {
            id: 1,
            name: 'Fireball',
            usedAs: 'limitedUse' as const,
            limit: { type: 'perDay' as const },
            total: 1,
            used: 0,
            spells: [{ id: 0, name: 'Fireball', level: 3 }],
          },
          { id: 2, name: 'Magic Missile', usedAs: 'slots' as const, level: 1 },
          { id: 3, name: 'Light', usedAs: 'atWill' as const, level: 0 },
        ],
        entryIdCount: 4,
      };
      const battle = {
        ...midRoundBattle,
        creatures: midRoundBattle.creatures.map((creature) => ({
          ...creature,
          ...(creature.id === 1 ? spellcasting : {}),
          selected: creature.id === 1 || creature.id === 2,
        })),
      };
      await open(page, '', theme, { battle });
      await expect(page.getByRole('toolbar', { name: 'Selected Creatures' })).toContainText(
        '2 selected',
      );
      await expect(page.getByRole('region', { name: 'active creature Goblin #1' })).toBeVisible();
      await expect(page.locator('.turn-banner')).toBeVisible();
      await expect(page.getByRole('group', { name: 'Goblin #1 spells' })).toBeVisible();

      await expectScreenshot(page, `mid-round-${theme}.png`);
      await expectAccessible(page);
    });

    // The SRD answered here, so the text is the same on every run.
    // Goblin #1's Fireball, with what was typed about it, its details open.
    const openSpellDetails = async (page: Page) => {
      await page.route('**/api/2024/spells/fireball', (route) =>
        route.fulfill({
          json: {
            index: 'fireball',
            name: 'Fireball',
            level: 3,
            school: { name: 'Evocation' },
            casting_time: 'Action',
            range: '150 feet',
            components: ['V', 'S', 'M'],
            material: 'a ball of bat guano and sulfur',
            duration: 'Instantaneous',
            description:
              'A bright streak flashes from you to a point you choose within range and then blossoms into a fiery explosion.\n  Flammable objects in the area start burning.',
            higher_level: 'The damage increases by 1d6 for each spell slot level above 3.',
          },
        }),
      );
      const fireball = {
        id: 1,
        name: 'Fireball',
        usedAs: 'limitedUse' as const,
        limit: { type: 'perDay' as const },
        total: 1,
        used: 0,
        spells: [
          {
            id: 0,
            name: 'Fireball',
            level: 3,
            srdSpell: 'fireball',
            description: 'Saved for the bridge.',
          },
        ],
      };
      const battle = {
        ...midRoundBattle,
        creatures: midRoundBattle.creatures.map((creature) =>
          creature.id === 1
            ? { ...creature, spellsAndAbilities: [fireball], entryIdCount: 2 }
            : creature,
        ),
      };
      await open(page, '', theme, { battle });
      await page.getByRole('button', { name: 'Fireball details' }).click();
      const details = page.getByRole('dialog', { name: 'Fireball' });
      await expect(details.getByRole('region', { name: 'From the SRD' })).toContainText(
        'Using a Higher-Level Spell Slot',
      );
    };

    test("(2a) a spell's details open, with SRD text and a description", async ({ page }) => {
      await openSpellDetails(page);

      await expectScreenshot(page, `spell-details-${theme}.png`);
      await expectAccessible(page);
    });

    test("(2b) a spell's details on a phone, as a sheet", { tag: '@phone' }, async ({ page }) => {
      await openSpellDetails(page);
      // The sheet has slid in before the scan.
      await page.waitForFunction(() =>
        document.getAnimations().every(({ playState }) => playState !== 'running'),
      );

      await expectScreenshot(page, `phone-spell-details-${theme}.png`);
      await expectAccessible(page);
    });

    // Goblin #1, the Active Creature, has spent its Recharge: its turn's prompt asks for a roll.
    const openRechargePrompt = async (page: Page) => {
      const breath = {
        id: 1,
        name: 'Fire Breath',
        usedAs: 'limitedUse' as const,
        limit: { type: 'recharge' as const, from: 5 },
        total: 1,
        used: 1,
        spells: [],
      };
      const battle = {
        ...midRoundBattle,
        creatures: midRoundBattle.creatures.map((creature) =>
          creature.id === 1
            ? { ...creature, spellsAndAbilities: [breath], entryIdCount: 2 }
            : creature,
        ),
        rechargePrompts: [{ creatureId: 1, limitedUseId: 1 }],
      };
      await open(page, '', theme, { battle });
      await expect(page.getByRole('group', { name: 'Recharge Fire Breath' })).toBeVisible();
    };

    test('(2c) a spent Recharge asking for a roll as its turn starts', async ({ page }) => {
      await openRechargePrompt(page);

      await expectScreenshot(page, `recharge-prompt-${theme}.png`);
      await expectAccessible(page);
    });

    test('(2d) a Recharge prompt on a phone', { tag: '@phone' }, async ({ page }) => {
      await openRechargePrompt(page);

      await expectScreenshot(page, `phone-recharge-prompt-${theme}.png`);
      await expectAccessible(page);
    });

    // Wellby is legendary: one action taken this turn (hatched), the pool part
    // spent, and a Legendary Resistance used.
    const openLegendary = async (page: Page) => {
      const legendary = {
        spellsAndAbilities: [
          {
            id: 0,
            name: 'Deathly Teleport',
            usedAs: 'legendaryAction' as const,
            cost: 1,
            oncePerTurn: true,
            usedThisTurn: true,
          },
          {
            id: 1,
            name: 'Disrupt Life',
            usedAs: 'legendaryAction' as const,
            cost: 2,
            oncePerTurn: false,
          },
        ],
        entryIdCount: 2,
        legendaryActions: { total: 3, used: 1 },
        legendaryResistance: { total: 3, used: 1 },
      };
      const battle = {
        ...midRoundBattle,
        creatures: midRoundBattle.creatures.map((creature) =>
          creature.id === 0 ? { ...creature, ...legendary } : creature,
        ),
      };
      await open(page, '', theme, { battle });
      await expect(page.getByRole('group', { name: 'Legendary', exact: true })).toBeVisible();
    };

    test('(2e) Legendary Actions and Resistance in their purple block', async ({ page }) => {
      await openLegendary(page);

      await expectScreenshot(page, `legendary-${theme}.png`);
      await expectAccessible(page);
    });

    test('(2f) Legendary Actions on a phone', { tag: '@phone' }, async ({ page }) => {
      await openLegendary(page);

      await expectScreenshot(page, `phone-legendary-${theme}.png`);
      await expectAccessible(page);
    });

    // A fixed Battle ID, Suspended so that nothing connects: the screenshot
    // is the same on every run.
    test('(3) the Share popover open', async ({ page }) => {
      await page.addInitScript(
        (battle) => {
          window.localStorage.setItem('battle', battle);
        },
        JSON.stringify({ ...visualBattle, ...sharedBattle }),
      );
      await open(page, '', theme, { keepBattle: true });
      await page.getByRole('button', { name: 'Sharing: Suspended' }).click();
      await expect(
        page.getByRole('dialog', { name: 'Player Session 6J1N-FPRM-G2BH' }),
      ).toBeVisible();

      await expectScreenshot(page, `share-popover-${theme}.png`);
      await expectAccessible(page);
    });

    test('(4) a dialog open', async ({ page }) => {
      await open(page, '', theme);
      await page.getByRole('button', { name: 'Battle Menu' }).click();
      await page.getByRole('menuitem', { name: 'Reset battle' }).click();
      await expect(page.getByRole('alertdialog', { name: 'Confirmation' })).toBeVisible();

      await expectScreenshot(page, `dialog-${theme}.png`);
      await expectAccessible(page);
    });

    for (const [button, name] of [
      ['About', 'about'],
      ['Shortcuts', 'shortcuts'],
    ]) {
      test(`(5) the ${button} panel`, async ({ page }) => {
        await open(page, '', theme);
        await page.getByRole('button', { name: button }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        // The maintainer is each copy's own (vite.config.mts): one fixed name
        // keeps the pixels the same in every fork.
        if (button === 'About') {
          await page
            .getByRole('dialog')
            .getByText(/^This project is maintained by /)
            .evaluate((element) => {
              element.textContent = 'This project is maintained by Example Maintainer.';
            });
        }

        // The panel and its backdrop are fixed to the viewport, which the click
        // leaves scrolled to the footer. A full-page screenshot stretches the
        // viewport to the page's height and sometimes clamps that scroll
        // partway, moving the panel and toolbar: so this state is the viewport.
        await expectScreenshot(page, `${name}-${theme}.png`, [], { fullPage: false });
        await expectAccessible(page);
      });
    }

    test("(6) the Offline Download's battle screen", async ({ page }) => {
      await open(page, offlineDownload, theme);

      await expectScreenshot(page, `offline-download-${theme}.png`);
      await expectAccessible(page);
    });

    test(
      '(7) the Player Session live on a phone',
      { tag: '@phone' },
      async ({ page, newContext }) => {
        const player = await joinPlayerSession(page, newContext, theme, devices['Pixel 7']);
        await expect(player.getByRole('banner')).toContainText('Live');
        await expect(player.getByRole('region', { name: 'Now and up next' })).toContainText('Now');

        await expectScreenshot(player, `player-live-phone-${theme}.png`, BATTLE_ID);
        await expectAccessible(player);
      },
    );

    test(
      '(8) the Player Session suspended on a phone, greyed out',
      { tag: '@phone' },
      async ({ page, newContext }) => {
        const player = await joinPlayerSession(page, newContext, theme, devices['Pixel 7']);
        await page.getByRole('banner').getByRole('button', { name: /^Shar/ }).click();
        await page.locator('#share-popover').getByRole('button', { name: 'Suspend' }).click();
        await expect(player.getByRole('banner')).toContainText('Waiting');
        await expect(player.locator('main')).toHaveClass(/player-main__stale/);
        // Let the colours finish crossfading to grey.
        await player.waitForTimeout(100);
        await player.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((animation) => animation instanceof CSSTransition)
              .map(({ finished }) => finished),
          ),
        );

        await expectScreenshot(player, `player-suspended-phone-${theme}.png`, BATTLE_ID);
        await expectAccessible(player);
      },
    );

    test(
      '(9) a battle mid-round on a phone, + Add Creature open',
      { tag: '@phone' },
      async ({ page }) => {
        await open(page, '', theme, { battle: midRoundBattle });
        await page.getByRole('button', { name: 'Add Creature' }).click();
        await expect(page.getByRole('dialog', { name: 'Add Creature' })).toBeVisible();
        // The sheet has faded in before the scan.
        await page.waitForFunction(() =>
          document.getAnimations().every(({ playState }) => playState !== 'running'),
        );

        await expectScreenshot(page, `phone-add-creature-${theme}.png`);
        await expectAccessible(page);
      },
    );
  });
}
