import {
  addAbility,
  addSpell,
  changeSpell,
  removeSpell,
  setLimitedUseUsed,
  spellsOf,
  undoRemoval,
  usesReaction,
} from './SpellsAndAbilitiesManager';
import { addTotalSpellSlots } from './CreatureManager';
import { nextInitiative, previousInitiative } from './InitiativeManager';
import defaultState from '../../test/fixtures/battle';
import type { Battle, Creature, LimitedUse, SpellOrAbility } from '../domain/types';

function battleWith(creature: Partial<Creature>): Battle {
  const [first, ...rest] = defaultState.creatures;
  return { ...defaultState, creatures: [{ ...first, ...creature }, ...rest] };
}

const wellby = (battle: Battle) => battle.creatures[0];
const entries = (battle: Battle) => wellby(battle).spellsAndAbilities;

const perDay = (total: number, used = 0): LimitedUse => ({
  id: 1,
  name: 'Fireball',
  usedAs: 'limitedUse',
  limit: { type: 'perDay' },
  total,
  used,
  spells: [{ id: 0, name: 'Fireball', level: 3 }],
});

const shared: LimitedUse = {
  id: 2,
  name: 'Protective Magic',
  usedAs: 'limitedUse',
  limit: { type: 'perDay' },
  total: 3,
  used: 0,
  spells: [
    { id: 0, name: 'Counterspell', level: 3 },
    { id: 1, name: 'Shield', level: 1 },
  ],
};

const light: SpellOrAbility = { id: 5, name: 'Light', usedAs: 'atWill', level: 0 };

describe('addSpell', () => {
  it('adds an at will spell, with its SRD link and level, under the next id', () => {
    const battle = addSpell(battleWith({ entryIdCount: 4 }), 0, {
      name: ' Light ',
      usedAs: 'atWill',
      srdSpell: 'light',
      level: 0,
    });
    expect(entries(battle)).toEqual([
      { id: 4, name: 'Light', usedAs: 'atWill', srdSpell: 'light', level: 0 },
    ]);
    expect(wellby(battle).entryIdCount).toBe(5);
    expect(battle.ariaAnnouncements).toEqual(['added spell Light to Wellby']);
  });

  it('adds a spell with what was typed about it, trimmed, on the spell', () => {
    const battle = addSpell(battleWith({}), 0, {
      name: 'Bramble',
      usedAs: 'limitedUse',
      limit: { type: 'perDay' },
      total: 1,
      description: '  Thorns sprout.  ',
    });
    expect(entries(battle)).toEqual([
      {
        id: 1,
        name: 'Bramble',
        usedAs: 'limitedUse',
        limit: { type: 'perDay' },
        total: 1,
        used: 0,
        spells: [{ id: 0, name: 'Bramble', description: 'Thorns sprout.' }],
      },
    ]);
  });

  it('keeps no description that is blank', () => {
    const battle = addSpell(battleWith({}), 0, {
      name: 'Light',
      usedAs: 'atWill',
      description: '   ',
    });
    expect(entries(battle)).toEqual([{ id: 0, name: 'Light', usedAs: 'atWill' }]);
  });

  it('adds a slot spell, giving its level a slot if it had none', () => {
    const battle = addSpell(battleWith({ totalSpellSlots: { '1st': 2 } }), 0, {
      name: 'Fireball',
      usedAs: 'slots',
      level: 3,
    });
    expect(entries(battle)).toEqual([{ id: 0, name: 'Fireball', usedAs: 'slots', level: 3 }]);
    expect(wellby(battle).totalSpellSlots).toEqual({ '1st': 2, '3rd': 1 });
  });

  it('adds a slot spell with no level, for homebrew, and no slots', () => {
    const battle = addSpell(battleWith({}), 0, { name: 'Bramble', usedAs: 'slots' });
    expect(entries(battle)).toEqual([{ id: 0, name: 'Bramble', usedAs: 'slots' }]);
    expect(wellby(battle).totalSpellSlots).toBeNull();
  });

  it('adds a Limited Use holding the spell, under ids for both', () => {
    const battle = addSpell(battleWith({ entryIdCount: 7 }), 0, {
      name: 'Misty Step',
      usedAs: 'limitedUse',
      level: 2,
      limit: { type: 'perRest' },
      total: 2,
    });
    expect(entries(battle)).toEqual([
      {
        id: 8,
        name: 'Misty Step',
        usedAs: 'limitedUse',
        limit: { type: 'perRest' },
        total: 2,
        used: 0,
        spells: [{ id: 7, name: 'Misty Step', level: 2 }],
      },
    ]);
    expect(wellby(battle).entryIdCount).toBe(9);
  });

  it('gives a Recharge exactly one use', () => {
    const battle = addSpell(battleWith({}), 0, {
      name: 'Web',
      usedAs: 'limitedUse',
      limit: { type: 'recharge', from: 5 },
      total: 3,
    });
    expect(entries(battle)?.[0]).toMatchObject({ total: 1, limit: { type: 'recharge', from: 5 } });
  });

  it('adds a spell it has already, used another way', () => {
    const battle = addSpell(battleWith({ spellsAndAbilities: [perDay(2)], entryIdCount: 2 }), 0, {
      name: 'fireball',
      usedAs: 'slots',
      level: 3,
    });
    expect(entries(battle)).toHaveLength(2);
  });

  it.each([
    ['the same way, by another case or spacing', { name: 'FIRE BALL', usedAs: 'limitedUse' }],
    ['the same way, among spells that share uses', { name: 'shield', usedAs: 'limitedUse' }],
    ['a blank name', { name: '  ', usedAs: 'atWill' }],
    ['a name too long', { name: 'S'.repeat(101), usedAs: 'atWill' }],
    ['a description too long', { name: 'Blink', usedAs: 'atWill', description: 'x'.repeat(1001) }],
    ['a description that is not text', { name: 'Blink', usedAs: 'atWill', description: 7 }],
    ['a cantrip cast from slots', { name: 'Light', usedAs: 'slots', level: 0 }],
    ['a level past 9th', { name: 'Wish', usedAs: 'slots', level: 10 }],
    ['no uses', { name: 'Blink', usedAs: 'limitedUse', total: 0 }],
    ['10 uses', { name: 'Blink', usedAs: 'limitedUse', total: 10 }],
    ['no limit', { name: 'Blink', usedAs: 'limitedUse', limit: undefined }],
    [
      'a Recharge from 1',
      { name: 'Blink', usedAs: 'limitedUse', limit: { type: 'recharge', from: 1 } },
    ],
    ['a Legendary Action', { name: 'Tail', usedAs: 'legendaryAction' }],
  ])('does nothing for %s', (_, draft) => {
    const battle = battleWith({ spellsAndAbilities: [perDay(2), shared] });
    const withDefaults = { limit: { type: 'perDay' }, total: 1, ...draft };
    expect(addSpell(battle, 0, withDefaults as never)).toBe(battle);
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
    expect(entries(addSpell(battle, 0, { name: 'Light', usedAs: 'atWill' }))).toHaveLength(49);
  });

  it('does nothing to a Creature with 50 spells and abilities already', () => {
    const battle = battleWith({ spellsAndAbilities: [shared, ...atWill(48)], entryIdCount: 99 });
    expect(addSpell(battle, 0, { name: 'Light', usedAs: 'atWill' })).toBe(battle);
  });
});

describe('Abilities', () => {
  const breath: LimitedUse = {
    id: 3,
    name: 'Fire Breath',
    usedAs: 'limitedUse',
    limit: { type: 'recharge', from: 5 },
    total: 1,
    used: 0,
    spells: [],
  };

  it('adds an ability that is not a spell to the Limited row, under the next id', () => {
    const battle = addAbility(battleWith({ entryIdCount: 7 }), 0, {
      name: ' Fire Breath ',
      limit: { type: 'recharge', from: 5 },
      total: 3,
      description: 'Cone of fire.',
      srdMonster: 'adult-red-dragon',
    });
    expect(entries(battle)).toEqual([
      {
        ...breath,
        id: 7,
        description: 'Cone of fire.',
        srdMonster: 'adult-red-dragon',
      },
    ]);
    expect(wellby(battle).entryIdCount).toBe(8);
    expect(battle.ariaAnnouncements).toEqual(['added ability Fire Breath to Wellby']);
  });

  it.each([
    ['a blank name', { name: ' ', limit: { type: 'perDay' }, total: 1 }],
    ['a name too long', { name: 'A'.repeat(101), limit: { type: 'perDay' }, total: 1 }],
    ['10 uses', { name: 'Roar', limit: { type: 'perDay' }, total: 10 }],
    ['no limit', { name: 'Roar', total: 1 }],
    ['the name of an ability it has', { name: 'fire breath', limit: { type: 'perDay' }, total: 1 }],
    ['the name of a Limited spell', { name: 'Fireball', limit: { type: 'perDay' }, total: 1 }],
    [
      'a description too long',
      { name: 'Roar', limit: { type: 'perDay' }, total: 1, description: 'x'.repeat(1001) },
    ],
  ])('does nothing for %s', (_, draft) => {
    const battle = battleWith({ spellsAndAbilities: [breath, perDay(1)] });
    expect(addAbility(battle, 0, draft as never)).toBe(battle);
  });

  it("changes an ability's limit, uses and description by its own id", () => {
    const spent = { ...breath, used: 1 };
    const battle = changeSpell(battleWith({ spellsAndAbilities: [spent] }), 0, 3, {
      usedAs: 'limitedUse',
      limit: { type: 'perDay' },
      total: 2,
      description: 'Twice a day.',
    });
    expect(entries(battle)).toEqual([
      { ...spent, limit: { type: 'perDay' }, total: 2, description: 'Twice a day.' },
    ]);
    expect(battle.ariaAnnouncements).toEqual(['changed Fire Breath on Wellby']);
  });

  it('gives an ability no level', () => {
    const battle = battleWith({ spellsAndAbilities: [breath] });
    const levelled = { usedAs: 'limitedUse', level: 2, limit: breath.limit, total: 1 } as const;
    expect(changeSpell(battle, 0, 3, levelled)).toBe(battle);
  });

  it('removes an ability whole, and puts it back', () => {
    const start = battleWith({ spellsAndAbilities: [perDay(1), breath] });
    const removed = removeSpell(start, 0, 3);
    expect(entries(removed)).toEqual([perDay(1)]);
    expect(removed.ariaAnnouncements).toEqual(['removed Fire Breath from Wellby']);
    expect(entries(undoRemoval(removed, 0, 3))).toEqual([perDay(1), breath]);
  });

  it('is used and restored by its own id', () => {
    const battle = setLimitedUseUsed(battleWith({ spellsAndAbilities: [breath] }), 0, 3, 1);
    expect(entries(battle)).toEqual([{ ...breath, used: 1 }]);
  });
});

describe('changeSpell', () => {
  it("changes a Limited Use's limit and uses, keeping as many spent as there still are", () => {
    const battle = changeSpell(battleWith({ spellsAndAbilities: [perDay(3, 3)] }), 0, 0, {
      usedAs: 'limitedUse',
      level: 3,
      limit: { type: 'perRest' },
      total: 2,
    });
    expect(entries(battle)).toEqual([{ ...perDay(2, 2), limit: { type: 'perRest' } }]);
    expect(battle.ariaAnnouncements).toEqual(['changed Fireball on Wellby']);
  });

  it("changes a slot spell's level in its place, giving the new level a slot", () => {
    const fireball: SpellOrAbility = { id: 6, name: 'Fireball', usedAs: 'slots', level: 3 };
    const battle = changeSpell(
      battleWith({ spellsAndAbilities: [fireball, light], totalSpellSlots: { '3rd': 2 } }),
      0,
      6,
      { usedAs: 'slots', level: 4 },
    );
    expect(entries(battle)).toEqual([{ ...fireball, level: 4 }, light]);
    expect(wellby(battle).totalSpellSlots).toEqual({ '3rd': 2, '4th': 1 });
  });
  it('changes what is typed about one of the spells that share uses, and only that', () => {
    const battle = changeSpell(battleWith({ spellsAndAbilities: [shared] }), 0, 1, {
      usedAs: 'limitedUse',
      level: shared.spells[1].level,
      limit: shared.limit,
      total: shared.total,
      description: 'Reaction, when hit. ',
    });
    expect(entries(battle)).toEqual([
      {
        ...shared,
        spells: [shared.spells[0], { ...shared.spells[1], description: 'Reaction, when hit.' }],
      },
    ]);
    expect(battle.ariaAnnouncements).toEqual(['changed Shield on Wellby']);
  });

  it('takes away a description left blank, and keeps one not sent', () => {
    const noted: SpellOrAbility = { ...light, description: 'Torch-bright.' };
    const kept = battleWith({ spellsAndAbilities: [noted] });
    expect(changeSpell(kept, 0, 5, { usedAs: 'atWill', level: 0 })).toBe(kept);
    const cleared = changeSpell(kept, 0, 5, { usedAs: 'atWill', level: 0, description: ' ' });
    expect(entries(cleared)).toEqual([light]);
  });

  it('sets a level on a slot spell that had none', () => {
    const bramble: SpellOrAbility = { id: 3, name: 'Bramble', usedAs: 'slots' };
    const battle = changeSpell(battleWith({ spellsAndAbilities: [bramble] }), 0, 3, {
      usedAs: 'slots',
      level: 2,
    });
    expect(entries(battle)).toEqual([{ ...bramble, level: 2 }]);
  });

  it("changes the uses of spells that share them, and one spell's level", () => {
    const battle = changeSpell(battleWith({ spellsAndAbilities: [shared] }), 0, 1, {
      usedAs: 'limitedUse',
      level: 2,
      limit: { type: 'perDay' },
      total: 1,
    });
    expect(entries(battle)).toEqual([
      { ...shared, total: 1, spells: [shared.spells[0], { ...shared.spells[1], level: 2 }] },
    ]);
  });

  it.each([
    ['one of the spells that share uses to another way', 1, { usedAs: 'atWill' }],
    ['a Limited Use spell to one cast from slots', 0, { usedAs: 'slots', level: 3 }],
    [
      'an at will spell to a Limited Use',
      8,
      { usedAs: 'limitedUse', limit: { type: 'perDay' }, total: 1 },
    ],
    ['to 10 uses', 0, { usedAs: 'limitedUse', limit: { type: 'perDay' }, total: 10 }],
    ['to a Legendary Action', 0, { usedAs: 'legendaryAction' }],
    ['to a description too long', 8, { usedAs: 'atWill', description: 'x'.repeat(1001) }],
    ['a spell it does not have', 9, { usedAs: 'atWill' }],
  ])('does nothing to change %s', (_, spellId, change) => {
    const fireballAtWill: SpellOrAbility = { id: 8, name: 'Fireball', usedAs: 'atWill' };
    const blurAndShield: LimitedUse = {
      ...shared,
      id: 4,
      spells: [
        { id: 1, name: 'Shield' },
        { id: 3, name: 'Blur' },
      ],
    };
    const battle = battleWith({ spellsAndAbilities: [perDay(2), fireballAtWill, blurAndShield] });
    expect(changeSpell(battle, 0, spellId, change as never)).toBe(battle);
  });

  it('does nothing when nothing changes', () => {
    const battle = battleWith({ spellsAndAbilities: [light] });
    expect(changeSpell(battle, 0, 5, { usedAs: 'atWill', level: 0 })).toBe(battle);
  });
});

describe('removeSpell and undoRemoval', () => {
  it('removes a spell, and puts it back whole in its place', () => {
    const removed = removeSpell(battleWith({ spellsAndAbilities: [light, perDay(2, 1)] }), 0, 0);
    expect(entries(removed)).toEqual([light]);
    expect(removed.ariaAnnouncements).toEqual(['removed Fireball from Wellby']);
    const back = undoRemoval(removed, 0, 0);
    expect(entries(back)).toEqual([light, perDay(2, 1)]);
    expect(back.removals).toEqual([]);
    expect(back.ariaAnnouncements).toContain('put Fireball back on Wellby');
  });

  it('removes one of the spells that share uses, leaving the rest under its name', () => {
    const removed = removeSpell(battleWith({ spellsAndAbilities: [shared] }), 0, 0);
    expect(entries(removed)).toEqual([{ ...shared, name: 'Shield', spells: [shared.spells[1]] }]);
    expect(entries(undoRemoval(removed, 0, 0))).toEqual([shared]);
  });

  it('puts one of the spells that share uses back, keeping the uses spent since', () => {
    const removed = removeSpell(battleWith({ spellsAndAbilities: [shared] }), 0, 0);
    const spent = setLimitedUseUsed(removed, 0, 2, 1);
    expect(entries(undoRemoval(spent, 0, 0))).toEqual([{ ...shared, used: 1 }]);
  });

  it('can be undone until the turn moves, either way', () => {
    const removed = removeSpell(battleWith({ spellsAndAbilities: [light] }), 0, 5);
    const started: Battle = { ...removed, round: 1, turn: 0, turns: [0], activeCreature: 0 };
    for (const moved of [nextInitiative(started), previousInitiative(started)]) {
      expect(moved.removals).toBeUndefined();
      expect(undoRemoval(moved, 0, 5)).toBe(moved);
    }
  });

  it('does nothing for a spell it does not have, or a removal it did not make', () => {
    const battle = battleWith({ spellsAndAbilities: [light] });
    expect(removeSpell(battle, 0, 9)).toBe(battle);
    expect(undoRemoval(battle, 0, 5)).toBe(battle);
    const removed = removeSpell(battle, 0, 5);
    expect(undoRemoval(removed, 1, 5)).toBe(removed);
  });
});

describe('setLimitedUseUsed', () => {
  it('sets how many uses are spent', () => {
    const battle = setLimitedUseUsed(battleWith({ spellsAndAbilities: [perDay(3)] }), 0, 1, 2);
    expect(entries(battle)).toEqual([perDay(3, 2)]);
    expect(battle.ariaAnnouncements).toEqual(['Wellby has used 2 Fireball']);
  });

  it('does nothing when its spent uses are unchanged', () => {
    const battle = battleWith({ spellsAndAbilities: [perDay(3, 1)] });
    expect(setLimitedUseUsed(battle, 0, 1, 1)).toBe(battle);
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

describe('Slots per level', () => {
  it('keeps at least 1 for a level with spells', () => {
    const battle = battleWith({
      totalSpellSlots: { '3rd': 2 },
      spellsAndAbilities: [{ id: 0, name: 'Fireball', usedAs: 'slots', level: 3 }],
    });
    expect(addTotalSpellSlots(battle, 0, '3rd', 0)).toBe(battle);
    expect(wellby(addTotalSpellSlots(battle, 0, '3rd', 1)).totalSpellSlots).toEqual({ '3rd': 1 });
  });
});

describe('Uses a Reaction', () => {
  const breath: LimitedUse = {
    id: 3,
    name: 'Parry',
    usedAs: 'limitedUse',
    limit: { type: 'perRest' },
    total: 1,
    used: 0,
    spells: [],
  };

  it('is kept on a spell added with the box ticked, and left off without it', () => {
    const shield = addSpell(battleWith({}), 0, {
      name: 'Shield',
      usedAs: 'slots',
      level: 1,
      reaction: true,
    });
    expect(entries(shield)).toEqual([
      { id: 0, name: 'Shield', usedAs: 'slots', level: 1, reaction: true },
    ]);
    const missile = addSpell(battleWith({}), 0, { name: 'Magic Missile', usedAs: 'atWill' });
    expect(entries(missile)?.[0]).not.toHaveProperty('reaction');
  });

  it("is kept on a Limited spell's own spell, not its entry", () => {
    const battle = addSpell(battleWith({}), 0, {
      name: 'Hellish Rebuke',
      usedAs: 'limitedUse',
      limit: { type: 'perDay' },
      total: 1,
      reaction: true,
    });
    const [entry] = entries(battle) as LimitedUse[];
    expect(entry).not.toHaveProperty('reaction');
    expect(entry.spells[0].reaction).toBe(true);
  });

  it('is kept on an ability added with the box ticked', () => {
    const battle = addAbility(battleWith({}), 0, {
      name: 'Parry',
      limit: { type: 'perRest' },
      total: 1,
      reaction: true,
    });
    expect(entries(battle)).toEqual([{ ...breath, id: 0, reaction: true }]);
  });

  it('is ticked and unticked from the change form, for a spell and for an ability', () => {
    const fireball: SpellOrAbility = { id: 6, name: 'Shield', usedAs: 'slots', level: 1 };
    const start = battleWith({ spellsAndAbilities: [fireball, breath] });
    const ticked = changeSpell(start, 0, 6, { usedAs: 'slots', level: 1, reaction: true });
    expect(entries(ticked)?.[0]).toEqual({ ...fireball, reaction: true });
    const unticked = changeSpell(ticked, 0, 6, { usedAs: 'slots', level: 1, reaction: false });
    expect(entries(unticked)?.[0]).toEqual({ ...fireball, reaction: false });
    const parry = changeSpell(start, 0, 3, {
      usedAs: 'limitedUse',
      limit: breath.limit,
      total: 1,
      reaction: true,
    });
    expect(entries(parry)?.[1]).toEqual({ ...breath, reaction: true });
  });

  it('is kept as it was by a change that does not send it', () => {
    const shield: SpellOrAbility = {
      id: 6,
      name: 'Shield',
      usedAs: 'slots',
      level: 1,
      reaction: true,
    };
    const battle = changeSpell(battleWith({ spellsAndAbilities: [shield] }), 0, 6, {
      usedAs: 'slots',
      level: 2,
    });
    expect(entries(battle)).toEqual([{ ...shield, level: 2 }]);
  });

  it('takes only true or false', () => {
    const battle = battleWith({ spellsAndAbilities: [light] });
    const draft = { name: 'Shield', usedAs: 'atWill', reaction: 'yes' } as never;
    expect(addSpell(battle, 0, draft)).toBe(battle);
    expect(addAbility(battle, 0, { ...breath, reaction: 1 } as never)).toBe(battle);
    expect(changeSpell(battle, 0, 5, { usedAs: 'atWill', level: 0, reaction: 'no' } as never)).toBe(
      battle,
    );
  });

  it("is read from a spell, or else the Limited Use it shares, such as a monster's Reactions", () => {
    const protective: LimitedUse = { ...shared, reaction: true };
    const [counterspell] = protective.spells;
    expect(usesReaction(protective, counterspell)).toBe(true);
    expect(usesReaction(protective, { ...counterspell, reaction: false })).toBe(false);
    expect(usesReaction(shared, counterspell)).toBe(false);
    expect(usesReaction(breath, spellsOf({ ...breath, reaction: true })[0])).toBe(true);
  });

  it('keeps a box unticked by hand, so the SRD does not tick it again', () => {
    const battle = addSpell(battleWith({}), 0, {
      name: 'Shield',
      usedAs: 'slots',
      level: 1,
      srdSpell: 'shield',
      reaction: false,
    });
    expect(entries(battle)?.[0]).toMatchObject({ reaction: false });
  });
});
