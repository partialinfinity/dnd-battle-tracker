import defaultState from '../../test/fixtures/battle';
import visualBattle from '../../test/fixtures/visualBattle';
import { readBattle } from './battleSchema';
import { toSaved } from '../state/SaveManager';
import {
  MAX_CONDITIONS,
  MAX_STORED_CREATURES,
  MAX_CREATURE_NAME_LENGTH,
  MAX_NOTES,
} from './limits';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_LIMITED_USES,
  MAX_SPELLS_AND_ABILITIES,
  MAX_SPELL_NAME_LENGTH,
} from './spellcasting';
import type { Battle, Creature, LimitedUse } from './types';

const saved = (battle: Battle) => JSON.parse(JSON.stringify(toSaved(battle)));

const base = saved(defaultState);
const first: Creature = base.creatures[0];

const withCreature = (creature: Record<string, unknown>) => ({
  ...base,
  creatures: [{ ...first, ...creature }, ...base.creatures.slice(1)],
});

const limitedUse = (more: Partial<LimitedUse>): LimitedUse => ({
  id: 0,
  name: 'Fireball',
  usedAs: 'limitedUse',
  limit: { type: 'perDay' },
  total: 3,
  used: 0,
  spells: [{ id: 1, name: 'Fireball' }],
  ...more,
});

const note = (i: number) => ({ text: `note ${i}`, appliedAtRound: 0, appliedAtSeconds: 0, id: i });
const condition = (i: number) => ({
  text: 'Blinded',
  appliedAtRound: 0,
  appliedAtSeconds: 0,
  url: 'https://example.com',
  id: `c${i}`,
});

describe('A Battle read from outside the app', () => {
  it('passes when the app saved it', () => {
    expect(readBattle(base)).not.toBeNull();
    expect(readBattle(saved(visualBattle))).not.toBeNull();
  });

  it('drops unknown keys rather than refusing them', () => {
    const read = readBattle({ ...withCreature({ extra: 1 }), shareEnabled: true });
    expect(read).not.toBeNull();
    expect(read).not.toHaveProperty('shareEnabled');
    expect(read!.creatures[0]).not.toHaveProperty('extra');
  });

  it("refuses a Controller's name longer than a hello can carry", () => {
    const controllers = (displayName: string) => ({
      ...base,
      controllers: { alice: { displayName, highWaterMark: 0 } },
    });
    expect(readBattle(controllers('x'.repeat(40)))).not.toBeNull();
    expect(readBattle(controllers('x'.repeat(41)))).toBeNull();
  });

  it("drops an old file's links, so neither a save nor the autosave holds one", () => {
    const read = readBattle(
      withCreature({ statBlock: 'https://evil.example/', conditions: [condition(0)] }),
    );
    expect(read).not.toBeNull();
    expect(read!.creatures[0]).not.toHaveProperty('statBlock');
    expect(read!.creatures[0].conditions[0]).not.toHaveProperty('url');
    expect(JSON.stringify(read)).not.toContain('example.com');
  });

  it('drops the fields kept only for the screen', () => {
    const read = readBattle({
      ...base,
      ariaAnnouncements: ['x'],
      errors: ['y'],
      loaded: true,
      autoSaveError: true,
    });
    for (const field of ['ariaAnnouncements', 'errors', 'loaded', 'autoSaveError']) {
      expect(read).not.toHaveProperty(field);
    }
  });

  it.each([
    ['not an object', 'battle'],
    ['an array', []],
    ['creatures that are not a list', { ...base, creatures: {} }],
    ['a round that is text', { ...base, round: '1' }],
    ['no round', { ...base, round: undefined }],
    ['a sharing state it does not know', { ...base, sharing: 'everyone' }],
    ['a secret that is not one', { ...base, battleSecret: 'not a secret' }],
    ['a name that is a number', withCreature({ name: 7 })],
    ['hit points that are text', withCreature({ healthPoints: '10' })],
    ['an alive that is not a boolean', withCreature({ alive: 'yes' })],
    ['notes that are not a list', withCreature({ notes: 'note' })],
    ['a note with no text', withCreature({ notes: [{ ...note(0), text: undefined }] })],
    [
      'a spell used in a way it does not know',
      withCreature({ spellsAndAbilities: [{ id: 0, name: 'x', usedAs: 'often' }] }),
    ],
    [
      'a Limited Use with a limit it does not know',
      withCreature({ spellsAndAbilities: [limitedUse({ limit: { type: 'weekly' } as never })] }),
    ],
    ['a dice roll with an Error result', withCreature({ initiativeRoll: { result: {} } })],
    [
      'a controller with a negative mark',
      { ...base, controllers: { a: { displayName: '', highWaterMark: -1 } } },
    ],
  ])('is refused with %s', (_, battle) => {
    expect(readBattle(battle)).toBeNull();
  });

  describe('is refused past each bound', () => {
    const creatures = (count: number) =>
      Array.from({ length: count }, (_, id) => ({ ...first, id }));

    it.each([
      // A save is read with room for older builds' Creatures: loading trims it (ADR 0012).
      [
        `${MAX_STORED_CREATURES + 1} Creatures`,
        { ...base, creatures: creatures(MAX_STORED_CREATURES + 1) },
      ],
      ['a name too long', withCreature({ name: 'x'.repeat(MAX_CREATURE_NAME_LENGTH + 1) })],
      ['an Alias too long', withCreature({ alias: 'x'.repeat(MAX_CREATURE_NAME_LENGTH + 1) })],
      ['a note too long', withCreature({ notes: [{ ...note(0), text: 'x'.repeat(1001) }] })],
      [
        `${MAX_NOTES + 1} notes`,
        withCreature({ notes: Array.from({ length: MAX_NOTES + 1 }, (_, i) => note(i)) }),
      ],
      [
        `${MAX_CONDITIONS + 1} Conditions`,
        withCreature({
          conditions: Array.from({ length: MAX_CONDITIONS + 1 }, (_, i) => condition(i)),
        }),
      ],
      ['5 1st-level spell slots', withCreature({ totalSpellSlots: { '1st': 5 } })],
      ['2 used 9th-level spell slots', withCreature({ usedSpellSlots: { '9th': 2 } })],
      ['a spell slot count that is not whole', withCreature({ totalSpellSlots: { '1st': 1.5 } })],
      [
        'a Limited Use total past its bound',
        withCreature({ spellsAndAbilities: [limitedUse({ total: MAX_LIMITED_USES + 1 })] }),
      ],
      [
        'a Limited Use used past its bound',
        withCreature({ spellsAndAbilities: [limitedUse({ used: MAX_LIMITED_USES + 1 })] }),
      ],
      [
        'a huge Limited Use count',
        withCreature({ spellsAndAbilities: [limitedUse({ total: 1e9 })] }),
      ],
      [
        'a Legendary Action pool past its bound',
        withCreature({ legendaryActions: { total: 10, used: 0 } }),
      ],
      [
        'Legendary Resistance past its bound',
        withCreature({ legendaryResistance: { total: 1, used: 10 } }),
      ],
      [
        `${MAX_SPELLS_AND_ABILITIES + 1} spells and abilities`,
        withCreature({
          spellsAndAbilities: Array.from({ length: MAX_SPELLS_AND_ABILITIES + 1 }, (_, id) => ({
            id,
            name: 'x',
            usedAs: 'atWill',
          })),
        }),
      ],
      [
        'a spell name too long',
        withCreature({
          spellsAndAbilities: [
            { id: 0, name: 'x'.repeat(MAX_SPELL_NAME_LENGTH + 1), usedAs: 'atWill' },
          ],
        }),
      ],
      [
        'a description too long',
        withCreature({
          spellsAndAbilities: [
            {
              id: 0,
              name: 'x',
              usedAs: 'atWill',
              description: 'x'.repeat(MAX_DESCRIPTION_LENGTH + 1),
            },
          ],
        }),
      ],
      [
        'a Legendary Action costing 4',
        withCreature({
          spellsAndAbilities: [
            { id: 0, name: 'x', usedAs: 'legendaryAction', cost: 4, oncePerTurn: false },
          ],
        }),
      ],
    ])('%s', (_, battle) => {
      expect(readBattle(battle)).toBeNull();
    });

    it('and passes at each bound', () => {
      expect(readBattle({ ...base, creatures: creatures(MAX_STORED_CREATURES) })).not.toBeNull();
      expect(
        readBattle(
          withCreature({
            name: 'x'.repeat(MAX_CREATURE_NAME_LENGTH),
            notes: Array.from({ length: MAX_NOTES }, (_, i) => note(i)),
            totalSpellSlots: { '1st': 4, '9th': 1 },
            spellsAndAbilities: [limitedUse({ total: MAX_LIMITED_USES, used: MAX_LIMITED_USES })],
            legendaryActions: { total: 9, used: 9 },
          }),
        ),
      ).not.toBeNull();
    });
  });

  it.each([NaN, Infinity])('refuses a number that is %s', (value) => {
    // JSON can't hold these, but a Battle passed in directly can.
    expect(readBattle({ ...base, round: value })).toBeNull();
    expect(readBattle(withCreature({ initiative: value }))).toBeNull();
  });

  it('gives a Battle saved before sharing a sharing state of not shared', () => {
    const { sharing: _, ...unshared } = base;
    expect(readBattle(unshared)?.sharing).toBe('notShared');
  });
});
