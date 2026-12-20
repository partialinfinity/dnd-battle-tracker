import type { Locator, Page } from '@playwright/test';
import { test, expect } from './external-requests';
import type { Battle, Creature } from '../src/domain/types';
import { SAVE_FORMAT_VERSION } from '../src/state/saveFormat';

// The card's spell rows laid out (#222): the label column fits the longest
// label, each slot level has a line of its own, and a pill is as wide as its name.

const caster: Creature = {
  name: 'Morwen',
  id: 0,
  initiative: 12,
  initiativeTieBreaker: null,
  temporaryHealthPoints: null,
  alive: true,
  conditions: [],
  notes: [],
  locked: false,
  shownToPlayers: true,
  hitPointsShownToPlayers: true,
  statBlock: null,
  armorClass: null,
  totalSpellSlots: { '1st': 4, '2nd': 3 },
  usedSpellSlots: { '1st': 1 },
  spellsAndAbilities: [
    { id: 1, name: 'Bless', usedAs: 'slots', level: 1 },
    { id: 2, name: 'Cure Wounds', usedAs: 'slots', level: 1 },
    { id: 3, name: 'Spiritual Weapon', usedAs: 'slots', level: 2 },
    {
      id: 4,
      name: 'Channel Divinity',
      usedAs: 'limitedUse',
      limit: { type: 'perRest' },
      total: 2,
      used: 0,
      spells: [],
    },
    { id: 5, name: 'Light', usedAs: 'atWill', level: 0 },
  ],
  entryIdCount: 6,
  selected: false,
};

const saved: Battle = {
  creatures: [caster],
  creatureIdCount: 1,
  activeCreature: null,
  focusedCreature: undefined,
  round: 0,
  ariaAnnouncements: [],
  errors: [],
  sharing: 'notShared',
  battleTrackerVersion: 'test',
  saveFormatVersion: SAVE_FORMAT_VERSION,
};

async function open(page: Page) {
  await page.addInitScript(
    (json) => window.localStorage.setItem('battle', json),
    JSON.stringify(saved),
  );
  await page.goto('');
  const rows = page.getByRole('group', { name: 'Morwen spells' });
  await expect(rows).toBeVisible();
  return rows;
}

const box = async (locator: Locator) => (await locator.boundingBox())!;

async function assertLayout(page: Page) {
  const rows = await open(page);

  // The label column is as wide as the longest label, and every row's spells start there.
  const labels = await rows
    .locator('.spell-row--label > span')
    .evaluateAll((spans) => spans.map((span) => span.getBoundingClientRect().width));
  const bodies = await rows
    .locator('.spell-row--body')
    .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().left));
  const gap = await rows.evaluate((element) => parseFloat(getComputedStyle(element).columnGap));
  const left = (await box(rows)).x;
  expect(new Set(bodies.map(Math.round)).size).toBe(1);
  expect(bodies[0] - left).toBeCloseTo(Math.max(...labels) + gap, 0);

  // Each slot level has a line of its own.
  const levels = rows.locator('.spell-level');
  await expect(levels).toHaveCount(2);
  const [first, second] = [await box(levels.nth(0)), await box(levels.nth(1))];
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height - 1);

  // A pill is only as wide as its name and its ⓘ.
  const pill = rows.locator('.spell-pill', { hasText: 'Bless' });
  const parts = await pill
    .locator('button')
    .evaluateAll((buttons) =>
      buttons.reduce((sum, button) => sum + button.getBoundingClientRect().width, 0),
    );
  expect((await box(pill)).width).toBeLessThanOrEqual(parts + 3);
}

test('The spell rows line up on the longest label, a slot level to a line', async ({ page }) => {
  await assertLayout(page);
});

test('The spell rows line up on a phone too', { tag: '@phone' }, async ({ page }) => {
  await assertLayout(page);
});
