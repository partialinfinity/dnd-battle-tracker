import { addSpell, setLimitedUseUsed, setUsesPerDay } from './SpellsAndAbilitiesManager';
import defaultState from '../../test/fixtures/battle';
import type { Battle, Creature, LimitedUse } from '../domain/types';

function battleWith(creature: Partial<Creature>): Battle {
  const [first, ...rest] = defaultState.creatures;
  return { ...defaultState, creatures: [{ ...first, ...creature }, ...rest] };
}

const wellby = (battle: Battle) => battle.creatures[0];
const entries = (battle: Battle) => wellby(battle).spellsAndAbilities;

const withSlots = { totalSpellSlots: { '1st': 2 } };

const perDay = (total: number, used = 0): LimitedUse => ({
  id: 1,
  name: 'Fireball',
  usedAs: 'limitedUse',
  limit: { type: 'perDay' },
  total,
  used,
  spells: [{ id: 0, name: 'Fireball' }],
});

const shared: LimitedUse = {
  id: 2,
  name: 'Counterspell / Shield',
  usedAs: 'limitedUse',
  limit: { type: 'perDay' },
  total: 3,
  used: 0,
  spells: [
    { id: 0, name: 'Counterspell' },
    { id: 1, name: 'Shield' },
  ],
};

describe('addSpell', () => {
  it('adds an at will spell to a Creature without spell slots', () => {
    const battle = addSpell(battleWith({ entryIdCount: 4 }), 0, 'Light');
    expect(entries(battle)).toEqual([{ id: 4, name: 'Light', usedAs: 'atWill' }]);
    expect(wellby(battle).entryIdCount).toBe(5);
    expect(battle.ariaAnnouncements).toEqual(['added spell Light to Wellby']);
  });

  it('adds a slot spell to a Creature with spell slots', () => {
    const battle = addSpell(battleWith(withSlots), 0, 'Shield');
    expect(entries(battle)).toEqual([{ id: 0, name: 'Shield', usedAs: 'slots' }]);
  });

  it('adds a spell to a Creature from a save without a list, trimmed', () => {
    const { spellsAndAbilities, entryIdCount, ...creature } = defaultState.creatures[0];
    const battle = { ...defaultState, creatures: [creature] };
    expect(entries(addSpell(battle, 0, '  Light '))).toEqual([
      { id: 0, name: 'Light', usedAs: 'atWill' },
    ]);
  });

  it('keeps the spells it has, adding the new one last', () => {
    const battle = addSpell(
      battleWith({ spellsAndAbilities: [perDay(2)], entryIdCount: 2 }),
      0,
      'Light',
    );
    expect(entries(battle)).toEqual([perDay(2), { id: 2, name: 'Light', usedAs: 'atWill' }]);
  });

  it.each(['Fireball', 'fire ball', ' FIREBALL'])(
    'does nothing when the Creature has the spell already, as %j',
    (name) => {
      const battle = battleWith({ spellsAndAbilities: [perDay(2)], entryIdCount: 2 });
      expect(addSpell(battle, 0, name)).toBe(battle);
    },
  );

  it('does nothing with a blank name', () => {
    const battle = battleWith({});
    expect(addSpell(battle, 0, '   ')).toBe(battle);
  });

  // Spells that share their uses count one each.
  const atWill = (count: number) =>
    Array.from({ length: count }, (_, id) => ({
      id: id + 10,
      name: `Spell ${id}`,
      usedAs: 'atWill' as const,
    }));

  it('adds a 50th spell', () => {
    const battle = battleWith({ spellsAndAbilities: [shared, ...atWill(47)], entryIdCount: 99 });
    expect(entries(addSpell(battle, 0, 'Light'))).toHaveLength(49);
  });

  it('does nothing to a Creature with 50 spells and abilities already', () => {
    const battle = battleWith({ spellsAndAbilities: [shared, ...atWill(48)], entryIdCount: 99 });
    expect(addSpell(battle, 0, 'Light')).toBe(battle);
  });
});

describe('setUsesPerDay', () => {
  it('makes a spell a per-day Limited Use, in its place', () => {
    const light = { id: 0, name: 'Light', usedAs: 'atWill' as const };
    const fireball = { id: 1, name: 'Fireball', usedAs: 'slots' as const };
    const battle = setUsesPerDay(
      battleWith({ spellsAndAbilities: [light, fireball], entryIdCount: 2 }),
      0,
      1,
      2,
    );
    expect(entries(battle)).toEqual([
      light,
      {
        id: 2,
        name: 'Fireball',
        usedAs: 'limitedUse',
        limit: { type: 'perDay' },
        total: 2,
        used: 0,
        spells: [{ id: 1, name: 'Fireball' }],
      },
    ]);
    expect(wellby(battle).entryIdCount).toBe(3);
    expect(battle.ariaAnnouncements).toEqual(['Wellby has 2 uses of Fireball']);
  });

  it("sets the uses of a spell's per-day Limited Use, found by the spell's id", () => {
    const battle = setUsesPerDay(battleWith({ spellsAndAbilities: [perDay(2)] }), 0, 0, 4);
    expect(entries(battle)).toEqual([perDay(4)]);
  });

  it('spends no more than the new total', () => {
    const battle = setUsesPerDay(battleWith({ spellsAndAbilities: [perDay(3, 3)] }), 0, 0, 1);
    expect(entries(battle)).toEqual([perDay(1, 1)]);
  });

  it('sets the uses of spells that share them, found by their own id', () => {
    const battle = setUsesPerDay(battleWith({ spellsAndAbilities: [shared] }), 0, 2, 1);
    expect(entries(battle)).toEqual([{ ...shared, total: 1 }]);
  });

  it.each([
    ['at will', {}, 'atWill'],
    ['from slots', withSlots, 'slots'],
  ])(
    'makes a spell whose per-day Limited Use is set to none a spell cast %s',
    (_, slots, usedAs) => {
      const battle = setUsesPerDay(
        battleWith({ ...slots, spellsAndAbilities: [perDay(2, 1)] }),
        0,
        0,
        0,
      );
      expect(entries(battle)).toEqual([{ id: 0, name: 'Fireball', usedAs }]);
    },
  );

  it('does nothing to spells that share their uses set to none', () => {
    const battle = battleWith({ spellsAndAbilities: [shared] });
    expect(setUsesPerDay(battle, 0, 2, 0)).toBe(battle);
  });

  it.each([-1, 10, 1.5])('does nothing for %d uses', (uses) => {
    const battle = battleWith({ spellsAndAbilities: [perDay(2)] });
    expect(setUsesPerDay(battle, 0, 0, uses)).toBe(battle);
  });

  it('does nothing for a spell the Creature does not have', () => {
    const battle = battleWith({ spellsAndAbilities: [perDay(2)] });
    expect(setUsesPerDay(battle, 0, 7, 1)).toBe(battle);
  });

  it('does nothing when its uses per day are unchanged', () => {
    const battle = battleWith({ spellsAndAbilities: [perDay(2)] });
    expect(setUsesPerDay(battle, 0, 0, 2)).toBe(battle);
  });

  it('does nothing to a spell already with none set to none', () => {
    const battle = battleWith({ spellsAndAbilities: [{ id: 0, name: 'Light', usedAs: 'atWill' }] });
    expect(setUsesPerDay(battle, 0, 0, 0)).toBe(battle);
  });
});

describe('setLimitedUseUsed', () => {
  it('does nothing when its spent uses are unchanged', () => {
    const battle = battleWith({ spellsAndAbilities: [perDay(3, 1)] });
    expect(setLimitedUseUsed(battle, 0, 1, 1)).toBe(battle);
  });

  it('sets how many uses are spent', () => {
    const battle = setLimitedUseUsed(battleWith({ spellsAndAbilities: [perDay(3)] }), 0, 1, 2);
    expect(entries(battle)).toEqual([perDay(3, 2)]);
    expect(battle.ariaAnnouncements).toEqual(['Wellby has used 2 Fireball']);
  });

  it.each([-1, 4, 0.5])('does nothing for %d spent', (used) => {
    const battle = battleWith({ spellsAndAbilities: [perDay(3)] });
    expect(setLimitedUseUsed(battle, 0, 1, used)).toBe(battle);
  });

  it('does nothing for an id that is not a Limited Use', () => {
    const battle = battleWith({ spellsAndAbilities: [perDay(3)] });
    expect(setLimitedUseUsed(battle, 0, 0, 1)).toBe(battle);
  });
});
