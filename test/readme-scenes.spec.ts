import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect, type NewContext } from './external-requests';
import { joinBattle } from './fixtures/player';
import { expectScreenshot } from './fixtures/screenshot';
import type { Battle, Creature, SpellOrAbility } from '../src/domain/types';
import { SAVE_FORMAT_VERSION } from '../src/state/saveFormat';

// The README's screenshots (Feature showcase, #184), each in the light and the
// dark theme, at 2x (the phones at their own scale). A Battle from the 2024 SRD:
// a Mage and an Adult Black Dragon in its lair, with two Player Characters,
// Morwen and Wellby. The README links the reference images in
// __screenshots__/readme-scenes.spec.ts/, which the "Update screenshots"
// workflow remakes, so they follow the app. Each scene loads a saved Battle,
// then asserts the feature it shows (sharing and Control are done through the
// app), so removing that feature fails the scene.

// The SRD's answers, fixed, so every run is offline and the same.
const srd = (name: string) =>
  JSON.parse(readFileSync(path.join(__dirname, 'fixtures', 'srd', `${name}.json`), 'utf8'));

async function stubSrd(page: Page) {
  for (const [kind, id] of [
    ['monsters', 'mage'],
    ['monsters', 'adult-black-dragon'],
    ['spells', 'fireball'],
  ]) {
    await page.route(`**/api/2024/${kind}/${id}`, (route) => route.fulfill({ json: srd(id) }));
  }
}

const creature = (overrides: Partial<Creature> & Pick<Creature, 'id' | 'name'>): Creature => ({
  initiative: undefined,
  initiativeRoll: undefined,
  initiativeTieBreaker: null,
  healthPoints: undefined,
  maxHealthPoints: undefined,
  temporaryHealthPoints: null,
  alive: true,
  conditions: [],
  notes: [],
  locked: false,
  shownToPlayers: true,
  hitPointsShownToPlayers: true,
  statBlock: null,
  armorClass: null,
  totalSpellSlots: null,
  usedSpellSlots: null,
  spellsAndAbilities: [],
  entryIdCount: 0,
  selected: false,
  ...overrides,
});

// The Adult Black Dragon's entries, as Add makes them from the SRD search.
const dragonEntries = ({ breathSpent = false } = {}): SpellOrAbility[] => [
  {
    id: 0,
    name: 'Acid Breath',
    usedAs: 'limitedUse',
    limit: { type: 'recharge', from: 5 },
    total: 1,
    used: breathSpent ? 1 : 0,
    spells: [],
    srdMonster: 'adult-black-dragon',
  },
  {
    id: 1,
    name: 'Cloud of Insects',
    usedAs: 'legendaryAction',
    cost: 1,
    oncePerTurn: true,
    srdMonster: 'adult-black-dragon',
  },
  {
    id: 2,
    name: 'Frightful Presence',
    usedAs: 'legendaryAction',
    cost: 1,
    oncePerTurn: true,
    srdMonster: 'adult-black-dragon',
  },
  {
    id: 3,
    name: 'Pounce',
    usedAs: 'legendaryAction',
    cost: 1,
    oncePerTurn: false,
    srdMonster: 'adult-black-dragon',
  },
];

// The Mage: no spell slots, its spells per day and at will. The SRD lists its
// Fireball at 4th level.
const perDay = (id: number, name: string, srdSpell: string, level: number, total: number) => ({
  id,
  name,
  usedAs: 'limitedUse' as const,
  limit: { type: 'perDay' as const },
  total,
  used: 0,
  spells: [{ id, name, level, srdSpell }],
});
const atWill = (id: number, name: string, srdSpell: string, level: number) => ({
  id,
  name,
  usedAs: 'atWill' as const,
  level,
  srdSpell,
});
const mageEntries: SpellOrAbility[] = [
  atWill(0, 'Light', 'light', 0),
  atWill(1, 'Mage Hand', 'mage-hand', 0),
  atWill(2, 'Detect Magic', 'detect-magic', 1),
  atWill(7, 'Mage Armor', 'mage-armor', 1),
  atWill(8, 'Prestidigitation', 'prestidigitation', 0),
  {
    ...perDay(3, 'Fireball', 'fireball', 4, 2),
    used: 1,
    spells: [
      {
        id: 3,
        name: 'Fireball',
        level: 4,
        srdSpell: 'fireball',
        description: 'Saved for when they bunch up on the causeway.',
      },
    ],
  },
  perDay(4, 'Invisibility', 'invisibility', 2, 2),
  perDay(5, 'Fly', 'fly', 3, 1),
  perDay(6, 'Cone of Cold', 'cone-of-cold', 5, 1),
];

// Morwen, a cleric: spell slots, and a cantrip.
const morwenEntries: SpellOrAbility[] = [
  { id: 0, name: 'Sacred Flame', usedAs: 'atWill', level: 0, srdSpell: 'sacred-flame' },
  { id: 1, name: 'Cure Wounds', usedAs: 'slots', level: 1, srdSpell: 'cure-wounds' },
  { id: 2, name: 'Spiritual Weapon', usedAs: 'slots', level: 2, srdSpell: 'spiritual-weapon' },
  { id: 3, name: 'Spirit Guardians', usedAs: 'slots', level: 3, srdSpell: 'spirit-guardians' },
];

const battle = (overrides: Partial<Battle>): Battle => ({
  creatures: [],
  creatureIdCount: 4,
  activeCreature: null,
  focusedCreature: undefined,
  round: 0,
  ariaAnnouncements: [],
  errors: [],
  sharing: 'notShared',
  battleTrackerVersion: 'test',
  saveFormatVersion: SAVE_FORMAT_VERSION,
  ...overrides,
});

const statBlock = (monster: string) => `https://www.dndbeyond.com/monsters/${monster}`;

// The lair in round 2, in initiative order: the Dragon, Morwen, the Mage, Wellby.
const lair = ({ active = 2, dragon = {} } = {}) => {
  const creatures = [
    creature({
      id: 0,
      name: 'Adult Black Dragon',
      alias: 'Something under the water',
      initiative: 21,
      initiativeRoll: { result: 21 },
      healthPoints: 142,
      maxHealthPoints: 195,
      armorClass: 19,
      srdMonster: 'adult-black-dragon',
      statBlock: statBlock('adult-black-dragon'),
      spellsAndAbilities: dragonEntries(),
      entryIdCount: 4,
      legendaryActions: { total: 3, used: 1 },
      legendaryResistance: { total: 3, used: 1 },
      ...dragon,
    }),
    creature({
      id: 1,
      name: 'Morwen',
      initiative: 18,
      initiativeRoll: { result: 18 },
      healthPoints: 31,
      maxHealthPoints: 45,
      armorClass: 18,
      totalSpellSlots: { '1st': 4, '2nd': 3, '3rd': 2 },
      usedSpellSlots: { '1st': 2, '2nd': 1 },
      spellsAndAbilities: morwenEntries,
      entryIdCount: 4,
      conditions: [
        {
          text: 'Poisoned',
          appliedAtRound: 1,
          appliedAtSeconds: 0,
          url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Poisoned',
          id: 'poisoned',
        },
      ],
    }),
    creature({
      id: 2,
      name: 'Mage',
      initiative: 14,
      initiativeRoll: { result: 14 },
      healthPoints: 52,
      maxHealthPoints: 81,
      armorClass: 15,
      srdMonster: 'mage',
      statBlock: statBlock('mage'),
      spellsAndAbilities: mageEntries,
      entryIdCount: 9,
    }),
    creature({
      id: 3,
      name: 'Wellby',
      initiative: 9,
      initiativeRoll: { result: 9 },
      healthPoints: 12,
      maxHealthPoints: 33,
      armorClass: 14,
    }),
  ];
  return battle({
    creatures,
    activeCreature: active,
    focusedCreature: active,
    round: 2,
    turn: active,
    turns: creatures.slice(0, active + 1).map(({ id }) => id),
  });
};

// Round 0: the party's initiative in, the monsters still to roll.
const setup = battle({
  creatures: [
    creature({
      id: 0,
      name: 'Morwen',
      initiative: 18,
      initiativeRoll: { result: 18 },
      healthPoints: 45,
      maxHealthPoints: 45,
      armorClass: 18,
    }),
    creature({
      id: 1,
      name: 'Wellby',
      initiative: 9,
      initiativeRoll: { result: 9 },
      healthPoints: 33,
      maxHealthPoints: 33,
      armorClass: 14,
    }),
    creature({
      id: 2,
      name: 'Mage',
      initiativeModifier: 2,
      healthPoints: 81,
      maxHealthPoints: 81,
      armorClass: 15,
      srdMonster: 'mage',
      statBlock: statBlock('mage'),
    }),
    creature({
      id: 3,
      name: 'Adult Black Dragon',
      initiativeModifier: 12,
      healthPoints: 195,
      maxHealthPoints: 195,
      armorClass: 19,
      srdMonster: 'adult-black-dragon',
      statBlock: statBlock('adult-black-dragon'),
    }),
  ],
});

const themes = ['light', 'dark'] as const;
type Theme = (typeof themes)[number];

async function open(page: Page, theme: Theme, saved: Battle) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await stubSrd(page);
  await page.addInitScript(
    (json) => window.localStorage.setItem('battle', json),
    JSON.stringify(saved),
  );
  await page.goto('');
  await expect(page.locator('.creature-scroll-effect')).toHaveCount(saved.creatures.length);
  await page.evaluate(() => document.fonts.ready);
}

// Shown at 2x, unmasked, from the top of the page.
async function scene(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectScreenshot(page, name, [], { scale: 'device' });
}

// A Pixel-sized phone (as in playwright.config.ts) in a context of its own.
const phone = (theme: Theme) => ({
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2.625,
  isMobile: true,
  hasTouch: true,
  colorScheme: theme,
  reducedMotion: 'reduce' as const,
});

// Each sharing gets a new Battle ID: the phones show a fixed one instead.
const pinBattleId = (page: Page) =>
  page.locator('.player-toolbar--session').evaluate((element) => {
    element.textContent = 'Player Session 6J1N-FPRM';
  });

for (const theme of themes) {
  test.describe(`${theme} theme`, () => {
    test.use({ viewport: { width: 1024, height: 900 }, deviceScaleFactor: 2 });

    test('hero: the Mage has the turn, the Dragon is cued', async ({ page }) => {
      await open(page, theme, lair());
      await expect(page.getByRole('region', { name: 'active creature Mage' })).toBeVisible();
      await expect(page.getByText(/When Mage.s turn ends: Legendary Action\?/)).toBeVisible();
      await scene(page, `hero-${theme}.png`);
    });

    test("spells: the Mage's Fireball, with its SRD text", async ({ page }) => {
      // The details are fixed just below their button, as tall as the room
      // under it allows, and the click scrolls by a varying amount: so the
      // button is put at the same height every time, with room under it,
      // and the scene is the viewport.
      await page.setViewportSize({ width: 1024, height: 1000 });
      await open(page, theme, lair());
      const fireball = page.getByRole('button', { name: 'Fireball details' });
      await fireball.evaluate((element) => {
        element.scrollIntoView({ block: 'start' });
        window.scrollBy(0, -280);
      });
      await fireball.click();
      const details = page.getByRole('dialog', { name: 'Fireball' });
      await expect(details.getByRole('region', { name: 'From the SRD' })).toBeVisible();
      await expect(details).toContainText('Saved for when they bunch up on the causeway.');
      await expectScreenshot(page, `spells-${theme}.png`, [], { fullPage: false, scale: 'device' });
    });

    test("monsters: the Dragon's turn, Acid Breath spent", async ({ page }) => {
      await open(page, theme, {
        ...lair({
          active: 0,
          dragon: {
            spellsAndAbilities: dragonEntries({ breathSpent: true }),
            legendaryActions: { total: 3, used: 0 },
          },
        }),
        round: 3,
        turns: [0],
        rechargePrompts: [{ creatureId: 0, limitedUseId: 0 }],
      });
      await expect(page.getByRole('group', { name: 'Recharge Acid Breath' })).toBeVisible();
      await scene(page, `monsters-${theme}.png`);
    });

    test('setup: round 0, the monsters still to roll', async ({ page }) => {
      await open(page, theme, setup);
      await expect(page.getByRole('button', { name: /^Roll the rest/ })).toBeVisible();
      await scene(page, `setup-${theme}.png`);
    });

    // The Dungeon Master shares the lair and grants Alice Control of Morwen.
    // Bob follows without Control. Both are on phones.
    async function share(page: Page, newContext: NewContext) {
      await open(page, theme, lair());
      await page.getByRole('banner').getByRole('button', { name: /^Shar/ }).click();
      const popover = page.locator('#share-popover');
      await popover.getByRole('button', { name: 'Start sharing', exact: true }).click();
      const link = (await popover.getByRole('link').getAttribute('href')) as string;
      await page.keyboard.press('Escape');

      const join = async (name: string) => {
        const player = await (await newContext(phone(theme))).newPage();
        await stubSrd(player);
        await player.goto(link);
        await joinBattle(player, name);
        await expect(player.locator('[data-creature-id]')).toHaveCount(4);
        await player.evaluate(() => document.fonts.ready);
        return player;
      };
      const alice = await join('Alice');
      const bob = await join('Bob');

      await page.getByRole('button', { name: 'Grant Control of Morwen to a Player' }).click();
      await page
        .getByRole('menu', { name: 'Who Controls Morwen?' })
        .getByRole('menuitemradio', { name: /^Alice/ })
        .click();
      await expect(page.getByRole('button', { name: 'Morwen Controlled by Alice' })).toBeVisible();
      await expect(alice.getByRole('status', { name: 'Control' })).toContainText('Morwen');
      await pinBattleId(alice);
      await pinBattleId(bob);
      return { alice, bob };
    }

    test('sharing: a Player and a Controller, on their phones', async ({ page, newContext }) => {
      const { alice, bob } = await share(page, newContext);
      await scene(bob, `share-player-${theme}.png`);
      await scene(alice, `share-controller-${theme}.png`);
    });
  });
}
