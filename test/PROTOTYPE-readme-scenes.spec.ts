// PROTOTYPE, throwaway (Feature showcase ticket, #184): README-specific scenes,
// with an encounter from the real SRD (a Mage and an Adult Black Dragon) and
// two Player Characters. Saves plain screenshots to docs/PROTOTYPE-readme-images/;
// it compares nothing. Build first (npm run build), then:
//   npx playwright test test/PROTOTYPE-readme-scenes.spec.ts
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect, type NewContext } from './external-requests';
import { joinBattle } from './fixtures/player';
import type { Battle, Creature, SpellOrAbility } from '../src/domain/types';

const out = (name: string) => path.join(__dirname, '..', 'docs', 'PROTOTYPE-readme-images', name);
const srd = (name: string) =>
  JSON.parse(readFileSync(path.join(__dirname, 'fixtures', 'PROTOTYPE-srd', `${name}.json`), 'utf8'));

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

// The 2024 SRD Adult Black Dragon, as Add makes it from the search.
const dragonEntries = ({ breathSpent = false, cloudTaken = false } = {}): SpellOrAbility[] => [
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
    usedThisTurn: cloudTaken,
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
  { id: 3, name: 'Pounce', usedAs: 'legendaryAction', cost: 1, oncePerTurn: false, srdMonster: 'adult-black-dragon' },
];

// The 2024 SRD Mage: no spell slots, its spells per day and at will.
const perDay = (id: number, name: string, srdSpell: string, level: number, total: number, used = 0) => ({
  id,
  name,
  usedAs: 'limitedUse' as const,
  limit: { type: 'perDay' as const },
  total,
  used,
  spells: [{ id, name, level, srdSpell }],
});
const atWill = (id: number, name: string, srdSpell: string, level: number) => ({
  id,
  name,
  usedAs: 'atWill' as const,
  level,
  srdSpell,
});
const mageEntries = (fireballsUsed = 1): SpellOrAbility[] => [
  atWill(0, 'Light', 'light', 0),
  atWill(1, 'Mage Hand', 'mage-hand', 0),
  atWill(2, 'Detect Magic', 'detect-magic', 1),
  atWill(7, 'Mage Armor', 'mage-armor', 1),
  atWill(8, 'Prestidigitation', 'prestidigitation', 0),
  { ...perDay(3, 'Fireball', 'fireball', 4, 2, fireballsUsed), spells: [{ id: 3, name: 'Fireball', level: 4, srdSpell: 'fireball', description: 'Saved for when they bunch up on the causeway.' }] },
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

const base = (overrides: Partial<Battle>): Battle => ({
  creatures: [],
  creatureIdCount: 4,
  activeCreature: null,
  focusedCreature: undefined,
  round: 0,
  ariaAnnouncements: [],
  errors: [],
  sharing: 'notShared',
  battleTrackerVersion: 'test',
  saveFormatVersion: 6,
  ...overrides,
});

// The lair, round 2. Order: the Dragon, Morwen, the Mage, Wellby.
const lair = ({ active = 2, dragon = {}, mage = {} } = {}) => {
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
      statBlock: 'https://www.dndbeyond.com/monsters/adult-black-dragon',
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
      statBlock: 'https://www.dndbeyond.com/monsters/mage',
      spellsAndAbilities: mageEntries(),
      entryIdCount: 9,
      ...mage,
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
  return base({
    creatures,
    activeCreature: active,
    focusedCreature: active,
    round: 2,
    turn: active,
    turns: creatures.slice(0, active + 1).map(({ id }) => id),
  });
};

// Round 0: the party in, the monsters still to roll.
const setup = base({
  creatures: [
    creature({ id: 0, name: 'Morwen', initiative: 18, initiativeRoll: { result: 18 }, healthPoints: 45, maxHealthPoints: 45, armorClass: 18 }),
    creature({ id: 1, name: 'Wellby', initiative: 9, initiativeRoll: { result: 9 }, healthPoints: 33, maxHealthPoints: 33, armorClass: 14 }),
    creature({ id: 2, name: 'Mage', initiativeModifier: 2, healthPoints: 81, maxHealthPoints: 81, armorClass: 15, srdMonster: 'mage', statBlock: 'https://www.dndbeyond.com/monsters/mage' }),
    creature({ id: 3, name: 'Adult Black Dragon', initiativeModifier: 12, healthPoints: 195, maxHealthPoints: 195, armorClass: 19, srdMonster: 'adult-black-dragon', statBlock: 'https://www.dndbeyond.com/monsters/adult-black-dragon' }),
  ],
});

async function stubSrd(page: Page) {
  for (const [kind, id] of [
    ['monsters', 'mage'],
    ['monsters', 'adult-black-dragon'],
    ['spells', 'fireball'],
  ])
    await page.route(`**/api/2024/${kind}/${id}`, (route) => route.fulfill({ json: srd(id) }));
}

const themes = ['light', 'dark'] as const;

async function open(page: Page, theme: (typeof themes)[number], battle: Battle) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await stubSrd(page);
  await page.addInitScript((saved) => window.localStorage.setItem('battle', saved), JSON.stringify(battle));
  await page.goto('');
  await expect(page.locator('.creature-scroll-effect')).toHaveCount(battle.creatures.length);
  await page.evaluate(() => document.fonts.ready);
}

const settle = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every(({ playState }) => playState !== 'running'));

const shot = async (page: Page, name: string, options: { fullPage?: boolean } = {}) => {
  // A full-page shot keeps the sticky toolbar where the page is scrolled to.
  if (options.fullPage !== false) await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page);
  await page.screenshot({ path: out(name), fullPage: true, animations: 'disabled', caret: 'hide', ...options });
};

for (const theme of themes) {
  test.describe(`${theme} desktop`, () => {
    test.use({ viewport: { width: 1024, height: 900 }, deviceScaleFactor: 2 });

    test('hero: the Mage has the turn, the Dragon is cued', async ({ page }) => {
      await open(page, theme, lair());
      await expect(page.getByRole('region', { name: 'active creature Mage' })).toBeVisible();
      await shot(page, `hero-${theme}.png`);
    });

    test("spells: the Mage's Fireball, with its SRD text", async ({ page }) => {
      await open(page, theme, lair());
      await page.getByRole('button', { name: 'Fireball details' }).click();
      await expect(
        page.getByRole('dialog', { name: 'Fireball' }).getByRole('region', { name: 'From the SRD' }),
      ).toBeVisible();
      await shot(page, `spells-${theme}.png`);
    });

    test("monsters: the Dragon's turn, Acid Breath spent", async ({ page }) => {
      const battle = {
        ...lair({ active: 0, dragon: { spellsAndAbilities: dragonEntries({ breathSpent: true }), legendaryActions: { total: 3, used: 0 } } }),
        round: 3,
        turns: [0],
        rechargePrompts: [{ creatureId: 0, limitedUseId: 0 }],
      };
      await open(page, theme, battle);
      await expect(page.getByRole('group', { name: 'Recharge Acid Breath' })).toBeVisible();
      await shot(page, `monsters-${theme}.png`);
    });

    test('setup: round 0, the monsters still to roll', async ({ page }) => {
      await open(page, theme, setup);
      await shot(page, `setup-${theme}.png`);
    });
  });

  test.describe(`${theme} sharing`, () => {
    test.use({ viewport: { width: 1024, height: 900 }, deviceScaleFactor: 2 });

    // The Dungeon Master shares the lair and gives Alice Control of Morwen;
    // Bob just follows along. Both are on phones.
    async function share(page: Page, newContext: NewContext) {
      await open(page, theme, lair());
      await page.getByRole('banner').getByRole('button', { name: /^Shar/ }).click();
      const popover = page.locator('#share-popover');
      await popover.getByRole('button', { name: 'Start sharing', exact: true }).click();
      const link = (await popover.getByRole('link').getAttribute('href'))!;
      await page.keyboard.press('Escape');

      const phone = async (name: string) => {
        const context = await newContext({
          viewport: { width: 412, height: 915 },
          deviceScaleFactor: 2.625,
          isMobile: true,
          hasTouch: true,
          colorScheme: theme,
          reducedMotion: 'reduce',
        });
        const player = await context.newPage();
        await stubSrd(player);
        await player.goto(link);
        await joinBattle(player, name);
        await player.evaluate(() => document.fonts.ready);
        return player;
      };
      const alice = await phone('Alice');
      const bob = await phone('Bob');

      await page.getByRole('button', { name: 'Grant Control of Morwen to a Player' }).click();
      await page.getByRole('menu', { name: 'Who Controls Morwen?' }).getByRole('menuitemradio', { name: /^Alice/ }).click();
      await expect(page.getByRole('button', { name: 'Morwen Controlled by Alice' })).toBeVisible();
      await expect(alice.getByRole('status', { name: 'Control' })).toContainText('Morwen');
      return { alice, bob };
    }

    test('a Player and a Controller, beside the Dungeon Master', async ({ page, newContext }) => {
      const { alice, bob } = await share(page, newContext);
      await shot(page, `share-dm-${theme}.png`);
      await shot(bob, `share-player-${theme}.png`);
      await shot(alice, `share-controller-${theme}.png`);
      // The Controller's own card, opened.
      const morwen = alice.locator('[data-creature-id]', { hasText: 'Morwen' });
      await morwen.scrollIntoViewIfNeeded();
      await shot(alice, `share-controller-viewport-${theme}.png`, { fullPage: false });
    });
  });
}
