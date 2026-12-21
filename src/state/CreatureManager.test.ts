import { partialCreature } from '../../test/fixtures/partialCreature';
import {
  killCreature,
  stabilizeCreature,
  damageCreature,
  healCreature,
  createCreature,
  addNoteToCreature,
  updateNoteForCreature,
  removeNoteFromCreature,
  addHitPointsToCreature,
  addArmorClassToCreature,
  addTemporaryHealthToCreature,
  addInitiativeToCreature,
  showCreature,
  resetCreature,
  getRawName,
  isCreatureStable,
  addTotalSpellSlots,
  addUsedSpellSlots,
  toggleSelect,
  setAlias,
  lockCreature,
  unlockCreature,
  hideCreature,
  showCreatureHitPoints,
  hideCreatureHitPoints,
  type CreatureStats,
} from './CreatureManager';
import { addCondition, removeCondition } from './ConditionsManager';
import defaultState from '../../test/fixtures/battle';
import { maxSpellSlots } from '../domain/spellcasting';
import type { Battle, Condition, SpellLevel } from '../domain/types';

vi.mock('./ConditionsManager');

// Only the fields a test is about.
const creatureStats = (fields: object) => fields as CreatureStats;

const unconsciousCondition = [{ text: 'Unconscious' }] as Condition[];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(addCondition).mockReturnValue(unconsciousCondition);
  vi.mocked(removeCondition).mockReturnValue([]);
});

describe('toggleSelect', () => {
  it('adds an aria announcement when a creature is selected', () => {
    const result = toggleSelect(defaultState, 0);
    expect(result.ariaAnnouncements).toContain('Wellby selected');
  });

  it('adds an aria announcement when a creature is unselected', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        defaultState.creatures[2],
      ],
    };
    const result = toggleSelect(state, 1);
    expect(result.ariaAnnouncements).toContain('Goblin #1 unselected');
  });

  it('sets the creature as focused when it is unselected', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = toggleSelect(state, 1);
    expect(result.focusedCreature).toBe(1);
  });

  it('does not set the creature as focused when it is the last to be unselected', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        defaultState.creatures[2],
      ],
    };
    const result = toggleSelect(state, 1);
    expect(result.focusedCreature).toBeUndefined();
  });
});

describe('killCreature', () => {
  it('adds an aria announcement for a single creature', () => {
    const result = killCreature(defaultState, 0);
    expect(result.ariaAnnouncements).toContain('Wellby killed/made unconscious');
  });

  it('adds an aria announcement for multiple selected creatures', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = killCreature(state, 0);
    expect(result.ariaAnnouncements).toContain('Wellby and 2 others killed/made unconscious');
  });
});

describe('stabilizeCreature', () => {
  it('adds an aria announcement for a single creature', () => {
    const result = stabilizeCreature(defaultState, 0);
    expect(result.ariaAnnouncements).toContain('Wellby stabilized');
  });

  it('adds an aria announcement for multiple selected creatures', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = stabilizeCreature(state, 0);
    expect(result.ariaAnnouncements).toContain('Wellby and 2 others stabilized');
  });
});

describe('damageCreature', () => {
  it('does nothing if a creature has no health points', () => {
    expect(damageCreature(defaultState, 0, 5)).toEqual(defaultState);
  });

  it('does nothing to an already dead creature without temporary health points', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        defaultState.creatures[1],
        {
          ...defaultState.creatures[2],
          healthPoints: 0,
          alive: false,
        },
      ],
    };

    expect(damageCreature(state, 2, 5)).toEqual(state);
  });

  it('does nothing to an already dead creature with 0 temporary health points', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        defaultState.creatures[1],
        {
          ...defaultState.creatures[2],
          healthPoints: 0,
          temporaryHealthPoints: 0,
          alive: false,
        },
      ],
    };

    expect(damageCreature(state, 2, 5)).toEqual(state);
  });

  it('does nothing if the damage is negative', () => {
    expect(damageCreature(defaultState, 1, -1)).toEqual(defaultState);
  });

  it('removes health points from a creature', () => {
    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        defaultState.creatures[1],
        {
          ...defaultState.creatures[2],
          healthPoints: 5,
        },
      ],
      ariaAnnouncements: ["damaged Goblin #2 by 5. Goblin #2's health is 5"],
    };

    expect(damageCreature(defaultState, 2, 5)).toEqual(expected);
  });

  it('removes temporary health points first', () => {
    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          temporaryHealthPoints: 5,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: [
        "damaged Goblin #1 by 5. Goblin #1's temporary health is 5. Goblin #1's health is 10",
      ],
    };

    expect(damageCreature(defaultState, 1, 5)).toEqual(expected);
  });

  it('removes all temporary health points before health points', () => {
    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          temporaryHealthPoints: 0,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: [
        "damaged Goblin #1 by 10. Goblin #1's temporary health is 0. Goblin #1's health is 10",
      ],
    };

    expect(damageCreature(defaultState, 1, 10)).toEqual(expected);
  });

  it('removes health points once temporary health points are down to 0', () => {
    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          temporaryHealthPoints: 0,
          healthPoints: 5,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: [
        "damaged Goblin #1 by 15. Goblin #1's temporary health is 0. Goblin #1's health is 5",
      ],
    };

    expect(damageCreature(defaultState, 1, 15)).toEqual(expected);
  });

  it('removes health points if temporary health points are already 0', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          temporaryHealthPoints: 0,
        },
        defaultState.creatures[2],
      ],
    };

    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          temporaryHealthPoints: 0,
          healthPoints: 5,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: [
        "damaged Goblin #1 by 5. Goblin #1's temporary health is 0. Goblin #1's health is 5",
      ],
    };

    expect(damageCreature(state, 1, 5)).toEqual(expected);
  });

  it('kills a creature with temporary health if enough damage is done', () => {
    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          temporaryHealthPoints: 0,
          healthPoints: 0,
          alive: false,
          conditions: unconsciousCondition,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: [
        "damaged Goblin #1 by 20. Goblin #1's temporary health is 0. Goblin #1's health is 0",
      ],
    };

    expect(damageCreature(defaultState, 1, 20)).toEqual(expected);
  });

  it('removes temporary health points from an already dead creature', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 0,
          alive: false,
          conditions: unconsciousCondition,
        },
        defaultState.creatures[2],
      ],
    };

    const expected = {
      ...state,
      creatures: [
        state.creatures[0],
        {
          ...state.creatures[1],
          temporaryHealthPoints: 5,
        },
        state.creatures[2],
      ],
      ariaAnnouncements: [
        "damaged Goblin #1 by 5. Goblin #1's temporary health is 5. Goblin #1's health is 0",
      ],
    };

    expect(damageCreature(state, 1, 5)).toEqual(expected);
  });

  it('kills a creature if it drops to 0 health points', () => {
    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        defaultState.creatures[1],
        {
          ...defaultState.creatures[2],
          healthPoints: 0,
          alive: false,
          conditions: unconsciousCondition,
        },
      ],
      ariaAnnouncements: ["damaged Goblin #2 by 10. Goblin #2's health is 0"],
    };

    expect(damageCreature(defaultState, 2, 10)).toEqual(expected);
  });

  it('kills a creature and sets its HP to 0 if it drops below 0 health points', () => {
    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        defaultState.creatures[1],
        {
          ...defaultState.creatures[2],
          healthPoints: 0,
          alive: false,
          conditions: unconsciousCondition,
        },
      ],
      ariaAnnouncements: ["damaged Goblin #2 by 100. Goblin #2's health is 0"],
    };

    expect(damageCreature(defaultState, 2, 100)).toEqual(expected);
  });
});

describe('healCreature', () => {
  it('does nothing if a creature has no health points', () => {
    expect(healCreature(defaultState, 0, 5)).toEqual(defaultState);
  });

  it('does nothing to a fully healed creature', () => {
    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ["healed Goblin #1 by 5. Goblin #1's health is 10"],
    };
    expect(healCreature(defaultState, 1, 5)).toEqual(expectedState);
  });

  it('does nothing if the damage is negative', () => {
    expect(healCreature(defaultState, 1, -1)).toEqual(defaultState);
  });

  it('adds health points to a creature', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ["healed Goblin #1 by 5. Goblin #1's health is 10"],
    };

    expect(healCreature(state, 1, 5)).toEqual(expectedState);
  });

  it("does not exceed a creature's maximum health points", () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ["healed Goblin #1 by 10. Goblin #1's health is 10"],
    };

    expect(healCreature(state, 1, 10)).toEqual(expectedState);
  });

  it('stabilizes a creature if it was dead and removes the unconscious condition', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 0,
          alive: false,
          conditions: unconsciousCondition,
        },
        defaultState.creatures[2],
      ],
    };

    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 1,
          alive: true,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["healed Goblin #1 by 1. Goblin #1's health is 1"],
    };

    expect(healCreature(state, 1, 1)).toEqual(expected);
    expect(removeCondition).toHaveBeenCalledTimes(1);
    expect(removeCondition).toHaveBeenCalledWith('Unconscious', state.creatures[1]);
  });

  it('heals a stable creature and removes the unconscious condition', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 0,
          conditions: unconsciousCondition,
        },
        defaultState.creatures[2],
      ],
    };

    const expected: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 1,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["healed Goblin #1 by 1. Goblin #1's health is 1"],
    };

    expect(healCreature(state, 1, 1)).toEqual(expected);
    expect(removeCondition).toHaveBeenCalledTimes(1);
    expect(removeCondition).toHaveBeenCalledWith('Unconscious', state.creatures[1]);
  });

  it('does not remove the unconscious condition if the creature was not dead', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
          conditions: unconsciousCondition,
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          conditions: unconsciousCondition,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["healed Goblin #1 by 5. Goblin #1's health is 10"],
    };

    expect(healCreature(state, 1, 5)).toEqual(expectedState);
  });
});

describe('getRawName', () => {
  it('strips numbers and whitespace from the name', () => {
    const rawName = getRawName('name 1');
    expect(rawName).toBe('name');
  });

  it('strips hashes from the name', () => {
    const rawName = getRawName('name #1');
    expect(rawName).toBe('name');
  });
});

describe('createCreature', () => {
  // The form gives what was typed: text (#259 refuses a Battle that keeps it).
  test('keeps an Armor Class typed in the form as a number', () => {
    const creature = createCreature(1, {
      name: 'name',
      initiative: { result: null },
      healthPoints: null,
      armorClass: '20',
    });
    expect(creature.armorClass).toBe(20);
  });

  test.each(['', '0', '-3', '1.5', 'abc'])('has no Armor Class for %j', (armorClass) => {
    const creature = createCreature(1, {
      name: 'name',
      initiative: { result: null },
      healthPoints: null,
      armorClass,
    });
    expect(creature.armorClass).toBeNull();
  });

  test('it creates a new creature given a name', () => {
    const expectedCreature = {
      name: 'name',
      initiative: null,
      initiativeRoll: { result: null },
      initiativeTieBreaker: null,
      initiativeModifier: null,
      alias: null,
      healthPoints: null,
      maxHealthPoints: null,
      armorClass: null,
      temporaryHealthPoints: null,
      id: 1,
      alive: true,
      conditions: [],
      notes: [],
      locked: false,
      shownToPlayers: true,
      hitPointsShownToPlayers: true,
      totalSpellSlots: null,
      usedSpellSlots: null,
      spellsAndAbilities: [],
      entryIdCount: 0,
      srdMonster: null,
      selected: false,
    };

    const creature = createCreature(1, {
      name: 'name',
      initiative: { result: null },
      healthPoints: null,
    });
    expect(creature).toEqual(expectedCreature);
  });

  test('it creates a new creature given a name, initiative, HP and AC', () => {
    const expectedCreature = {
      name: 'name',
      initiative: 13,
      initiativeRoll: { result: 13 },
      initiativeTieBreaker: null,
      initiativeModifier: null,
      alias: null,
      healthPoints: 10,
      armorClass: 20,
      maxHealthPoints: 10,
      temporaryHealthPoints: null,
      id: 1,
      alive: true,
      conditions: [],
      notes: [],
      locked: false,
      shownToPlayers: true,
      hitPointsShownToPlayers: true,
      totalSpellSlots: null,
      usedSpellSlots: null,
      spellsAndAbilities: [],
      entryIdCount: 0,
      srdMonster: null,
      selected: false,
    };

    const creature = createCreature(1, {
      name: 'name',
      initiative: { result: 13 },
      healthPoints: 10,
      armorClass: 20,
    });
    expect(creature).toEqual(expectedCreature);
  });

  test('it creates a new creature given a name, initiative, HP, AC and a number', () => {
    const expectedCreature = {
      name: 'name #3',
      initiative: 13,
      initiativeRoll: { result: 13 },
      initiativeTieBreaker: null,
      initiativeModifier: null,
      alias: null,
      healthPoints: 10,
      maxHealthPoints: 10,
      armorClass: 20,
      temporaryHealthPoints: null,
      id: 1,
      alive: true,
      conditions: [],
      notes: [],
      locked: false,
      shownToPlayers: true,
      hitPointsShownToPlayers: true,
      totalSpellSlots: null,
      usedSpellSlots: null,
      spellsAndAbilities: [],
      entryIdCount: 0,
      srdMonster: null,
      selected: false,
    };

    const creature = createCreature(1, {
      name: 'name',
      number: 3,
      initiative: { result: 13 },
      healthPoints: 10,
      armorClass: 20,
    });
    expect(creature).toEqual(expectedCreature);
  });

  test.each([[0], [-1]])("it sets a creature's HP to 1 if it is 0 or less", (hp: number) => {
    const creature = creatureStats({
      name: 'name',
      initiative: { result: 13 },
      healthPoints: hp,
    });
    const createdCreature = createCreature(1, creature);
    expect(createdCreature.healthPoints).toBe(1);
    expect(createdCreature.maxHealthPoints).toBe(1);
  });

  const fromSrd = (stats: object) =>
    createCreature(
      1,
      creatureStats({ name: 'name', initiative: { result: 13 }, healthPoints: 10, stats }),
    );

  test('it saves no stat block link: each device builds its own', () => {
    const createdCreature = fromSrd({ id: 'goblin-boss', name: 'Goblin Boss', spellsPerDay: [] });
    expect(createdCreature).not.toHaveProperty('statBlock');
    expect(JSON.stringify(createdCreature)).not.toContain('dndbeyond');
  });

  test("it takes the SRD monster's initiative modifier", () => {
    const createdCreature = fromSrd({ name: 'name', initiativeModifier: 12, spellsPerDay: [] });
    expect(createdCreature.initiativeModifier).toBe(12);
  });

  test('it saves which SRD monster it was created from', () => {
    const createdCreature = fromSrd({ id: 'mage', name: 'Mage', spellsPerDay: [] });
    expect(createdCreature.srdMonster).toBe('mage');
  });

  test("it adds the SRD monster's limited abilities as Limited Uses, leaving their text in the SRD", () => {
    const createdCreature = fromSrd({
      id: 'adult-red-dragon',
      name: 'Adult Red Dragon',
      spellsPerDay: [],
      abilities: [
        {
          name: 'Fire Breath',
          limit: { type: 'recharge', from: 5 },
          total: 1,
          description: 'It exhales fire.',
        },
        { name: 'Roar', limit: { type: 'perDay' }, total: 12, description: 'It roars.' },
      ],
    });
    const ability = {
      usedAs: 'limitedUse',
      used: 0,
      spells: [],
      srdMonster: 'adult-red-dragon',
    };
    expect(createdCreature.spellsAndAbilities).toEqual([
      { ...ability, id: 0, name: 'Fire Breath', limit: { type: 'recharge', from: 5 }, total: 1 },
      { ...ability, id: 1, name: 'Roar', limit: { type: 'perDay' }, total: 9 },
    ]);
    expect(createdCreature.entryIdCount).toBe(2);
  });

  test("it marks what came from the SRD monster's Reactions section as using a Reaction", () => {
    const createdCreature = fromSrd({
      id: 'mage',
      name: 'Mage',
      spellsPerDay: [
        {
          name: 'Counterspell / Shield',
          times: 3,
          reaction: true,
          spells: [{ name: 'Shield', srdSpell: 'shield', level: 1 }],
        },
        { name: 'Fireball', times: 2, spells: [{ name: 'Fireball', srdSpell: 'fireball' }] },
      ],
      abilities: [
        { name: 'Parry', limit: { type: 'perDay' }, total: 1, description: '', reaction: true },
      ],
    });
    expect(
      createdCreature.spellsAndAbilities?.map(({ name, reaction }) => [name, reaction ?? false]),
    ).toEqual([
      ['Counterspell / Shield', true],
      ['Fireball', false],
      ['Parry', true],
    ]);
  });

  test("it adds the SRD monster's Legendary Actions at cost 1, a pool of 3, and its Legendary Resistance", () => {
    const createdCreature = fromSrd({
      id: 'lich',
      name: 'Lich',
      spellsPerDay: [],
      legendaryActions: [
        { name: 'Deathly Teleport', description: 'It teleports.', oncePerTurn: true },
        { name: 'Disrupt Life', description: 'Necrotic.', oncePerTurn: false },
      ],
      legendaryResistance: 4,
    });
    const legendary = { usedAs: 'legendaryAction', cost: 1, srdMonster: 'lich' };
    expect(createdCreature.spellsAndAbilities).toEqual([
      { ...legendary, id: 0, name: 'Deathly Teleport', oncePerTurn: true },
      { ...legendary, id: 1, name: 'Disrupt Life', oncePerTurn: false },
    ]);
    expect(createdCreature.legendaryActions).toEqual({ total: 3, used: 0 });
    expect(createdCreature.legendaryResistance).toEqual({ total: 4, used: 0 });
  });

  test('it gives a monster without them no pool or Legendary Resistance', () => {
    const createdCreature = fromSrd({ id: 'mage', name: 'Mage', spellsPerDay: [] });
    expect(createdCreature.legendaryActions ?? null).toBeNull();
    expect(createdCreature.legendaryResistance ?? null).toBeNull();
  });

  test("it adds the SRD monster's spells per day as Limited Uses, shared ones as one", () => {
    const createdCreature = fromSrd({
      id: 'mage',
      name: 'Mage',
      spellsPerDay: [
        {
          name: 'Fireball',
          times: 2,
          spells: [{ name: 'Fireball', srdSpell: 'fireball', level: 4 }],
        },
        {
          name: 'Counterspell / Shield',
          times: 3,
          spells: [
            { name: 'Counterspell', srdSpell: 'counterspell', level: 3 },
            { name: 'Shield', srdSpell: null, level: null },
          ],
        },
      ],
    });
    const perDay = { usedAs: 'limitedUse', limit: { type: 'perDay' }, used: 0, srdMonster: 'mage' };
    expect(createdCreature.spellsAndAbilities).toEqual([
      {
        ...perDay,
        id: 1,
        name: 'Fireball',
        total: 2,
        spells: [{ id: 0, name: 'Fireball', srdSpell: 'fireball', level: 4, srdMonster: 'mage' }],
      },
      {
        ...perDay,
        id: 4,
        name: 'Counterspell / Shield',
        total: 3,
        spells: [
          { id: 2, name: 'Counterspell', srdSpell: 'counterspell', level: 3, srdMonster: 'mage' },
          { id: 3, name: 'Shield', srdSpell: null, level: null, srdMonster: 'mage' },
        ],
      },
    ]);
    expect(createdCreature.entryIdCount).toBe(5);
    expect(createdCreature.totalSpellSlots).toBeNull();
  });

  test("it adds the SRD monster's at will spells, after its Limited Uses", () => {
    const createdCreature = fromSrd({
      id: 'mage',
      name: 'Mage',
      atWill: [{ name: 'Light', srdSpell: 'light', level: 0 }],
      spellsPerDay: [
        {
          name: 'Fireball',
          times: 2,
          spells: [{ name: 'Fireball', srdSpell: 'fireball', level: 4 }],
        },
      ],
    });
    expect(createdCreature.spellsAndAbilities?.[1]).toEqual({
      id: 2,
      name: 'Light',
      usedAs: 'atWill',
      srdSpell: 'light',
      level: 0,
      srdMonster: 'mage',
    });
    expect(createdCreature.entryIdCount).toBe(3);
  });

  test('it caps a prefilled Limited Use at 9 uses', () => {
    const createdCreature = fromSrd({
      name: 'name',
      spellsPerDay: [
        { name: 'Blink', times: 12, spells: [{ name: 'Blink', srdSpell: null, level: null }] },
      ],
    });
    expect(createdCreature.spellsAndAbilities?.[0]).toMatchObject({ total: 9 });
  });
});

describe('addNoteToCreature', () => {
  it('adds a note to a creature including an ID and application round and time', () => {
    const state: Battle = {
      ...defaultState,
      round: 2,
    };

    const result = addNoteToCreature(state, 1, 'some note', false);

    const expectedNote = {
      text: 'some note',
      appliedAtRound: 2,
      appliedAtSeconds: 6,
      id: 0,
    };

    const expectedState = {
      ...state,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [expectedNote],
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['note added to Goblin #1'],
    };
    expect(result).toEqual(expectedState);
  });

  it('increments the id based on the highest existing id when a note is added', () => {
    const note1 = {
      text: 'some note',
      appliedAtRound: 0,
      appliedAtSeconds: 0,
      id: 3,
    };
    const note2 = {
      text: 'some note',
      appliedAtRound: 0,
      appliedAtSeconds: 0,
      id: 4,
    };
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [note1, note2],
        },
        defaultState.creatures[2],
      ],
    };

    const result = addNoteToCreature(state, 1, 'some note', false);

    const expectedNote = {
      text: 'some note',
      appliedAtRound: 0,
      appliedAtSeconds: 0,
      id: 5,
    };

    const expectedState = {
      ...state,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [note1, note2, expectedNote],
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['note added to Goblin #1'],
    };
    expect(result).toEqual(expectedState);
  });

  it('increments the id regardless of the order of other notes', () => {
    const note1 = {
      text: 'some note',
      appliedAtRound: 0,
      appliedAtSeconds: 0,
      id: 3,
    };
    const note2 = {
      text: 'some note',
      appliedAtRound: 0,
      appliedAtSeconds: 0,
      id: 4,
    };
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [note2, note1],
        },
        defaultState.creatures[2],
      ],
    };

    const result = addNoteToCreature(state, 1, 'some note', false);

    const expectedNote = {
      text: 'some note',
      appliedAtRound: 0,
      appliedAtSeconds: 0,
      id: 5,
    };

    const expectedState = {
      ...state,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [note2, note1, expectedNote],
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['note added to Goblin #1'],
    };
    expect(result).toEqual(expectedState);
  });

  it('adds a note as a condition to a creature if isCondition is true', () => {
    const state: Battle = {
      ...defaultState,
      round: 2,
    };

    const result = addNoteToCreature(state, 1, 'Unconscious', true);

    const expectedState = {
      ...state,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          conditions: unconsciousCondition,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Unconscious condition added to Goblin #1'],
    };
    expect(result).toEqual(expectedState);
    expect(addCondition).toHaveBeenCalledTimes(1);
    expect(addCondition).toHaveBeenCalledWith('Unconscious', state.creatures[1], 2);
  });
});

describe('updateNoteForCreature', () => {
  it('updates a note without changing other notes', () => {
    const note1 = {
      text: 'some note',
      appliedAtRound: 2,
      appliedAtSeconds: 6,
      id: 0,
    };
    const note2 = {
      text: 'some note',
      appliedAtRound: 2,
      appliedAtSeconds: 6,
      id: 1,
    };
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [note1, note2],
        },
        defaultState.creatures[2],
      ],
    };

    const result = updateNoteForCreature(state, 1, 1, 'new value');

    const expectedNote = {
      ...note2,
      text: 'new value',
    };
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [note1, expectedNote],
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['note updated for Goblin #1'],
    };
    expect(result).toEqual(expectedState);
  });

  it('does nothing if the note to be updated does not exist', () => {
    const result = updateNoteForCreature(defaultState, 1, 1, 'new value');
    expect(result).toEqual(defaultState);
  });

  it('does nothing if the creature to be updated does not exist', () => {
    const result = updateNoteForCreature(defaultState, 5, 1, 'new value');
    expect(result).toEqual(defaultState);
  });
});

describe('removeNoteFromCreature', () => {
  it('removes a note from a creature', () => {
    const note = {
      text: 'some note',
      appliedAtRound: 2,
      appliedAtSeconds: 6,
      id: 0,
    };
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [note],
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['note removed from Goblin #1'],
    };

    const result = removeNoteFromCreature(state, 1, note, false);

    expect(result).toEqual(expectedState);
  });

  it('does not remove other notes with the same text as the one being removed', () => {
    const note = {
      text: 'some note',
      appliedAtRound: 2,
      appliedAtSeconds: 6,
      id: 0,
    };
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [
            {
              text: 'some note',
              appliedAtRound: 2,
              appliedAtSeconds: 6,
              id: 1,
            },
            note,
          ],
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [
            {
              text: 'some note',
              appliedAtRound: 2,
              appliedAtSeconds: 6,
              id: 1,
            },
          ],
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['note removed from Goblin #1'],
    };

    const result = removeNoteFromCreature(state, 1, note, false);

    expect(result).toEqual(expectedState);
  });

  it('removes all notes with the same id from a creature', () => {
    const note = {
      text: 'some note',
      appliedAtRound: 2,
      appliedAtSeconds: 6,
      id: 0,
    };
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          notes: [note, note],
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['note removed from Goblin #1'],
    };

    const result = removeNoteFromCreature(state, 1, note, false);

    expect(result).toEqual(expectedState);
  });

  it('removes a condition from a creature if isCondition is true', () => {
    const condition = {
      text: 'blinded',
      appliedAtRound: 2,
      appliedAtSeconds: 6,
    } as Condition;

    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          conditions: [condition],
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['blinded condition removed from Goblin #1'],
    };

    const result = removeNoteFromCreature(state, 1, condition, true);

    expect(result).toEqual(expectedState);
    expect(removeCondition).toHaveBeenCalledTimes(1);
    expect(removeCondition).toHaveBeenCalledWith(condition.text, state.creatures[1]);
  });
});

describe('addHitPointsToCreature', () => {
  it('adds hp to a creature that does not already have it', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        {
          ...defaultState.creatures[0],
          healthPoints: 10,
          maxHealthPoints: 10,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Wellby's hp is 10, max hp is 10"],
    };

    const result = addHitPointsToCreature(defaultState, 0, 10);
    expect(result).toEqual(expectedState);
  });

  it('sets hp to 0 if creature is dead', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        {
          ...defaultState.creatures[0],
          alive: false,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
    };

    const expectedState = {
      ...state,
      creatures: [
        {
          ...state.creatures[0],
          healthPoints: 0,
          maxHealthPoints: 10,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Wellby's hp is 0, max hp is 10"],
    };

    const result = addHitPointsToCreature(state, 0, 10);
    expect(result).toEqual(expectedState);
  });

  it("updates a creature's hp if it is on full hp and the max hp increases", () => {
    const result = addHitPointsToCreature(defaultState, 1, 30);

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 30,
          maxHealthPoints: 30,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's hp is 30, max hp is 30"],
    };
    expect(result).toEqual(expectedState);
  });

  it("updates a creature's hp if it is on less than full hp and the max hp increases", () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
        },
        defaultState.creatures[2],
      ],
    };

    const result = addHitPointsToCreature(state, 1, 20);

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 15,
          maxHealthPoints: 20,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's hp is 15, max hp is 20"],
    };
    expect(result).toEqual(expectedState);
  });

  it("updates a creature's hp if it is on full hp and the max hp decreases", () => {
    const result = addHitPointsToCreature(defaultState, 1, 5);

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
          maxHealthPoints: 5,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's hp is 5, max hp is 5"],
    };
    expect(result).toEqual(expectedState);
  });

  it("updates a creature's hp if it is on less than full hp and the max hp decreases below it", () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
        },
        defaultState.creatures[2],
      ],
    };

    const result = addHitPointsToCreature(state, 1, 2);

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 2,
          maxHealthPoints: 2,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's hp is 2, max hp is 2"],
    };
    expect(result).toEqual(expectedState);
  });

  it("updates a creature's hp if it is on less than full hp and the max hp decreases whilst staying above it", () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
        },
        defaultState.creatures[2],
      ],
    };

    const result = addHitPointsToCreature(state, 1, 7);

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
          maxHealthPoints: 7,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's hp is 5, max hp is 7"],
    };
    expect(result).toEqual(expectedState);
  });

  it('does nothing to a creature if it is on full hp and the max hp stays the same', () => {
    const result = addHitPointsToCreature(defaultState, 1, 10);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ["Goblin #1's hp is 10, max hp is 10"],
    };
    expect(result).toEqual(expectedState);
  });

  it('does nothing to a creature if it is on less than full hp and the max hp stays the same', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          healthPoints: 5,
        },
        defaultState.creatures[2],
      ],
    };

    const result = addHitPointsToCreature(state, 1, 10);

    const expectedState = {
      ...state,
      ariaAnnouncements: ["Goblin #1's hp is 5, max hp is 10"],
    };
    expect(result).toEqual(expectedState);
  });

  it('does nothing to a creature if 0 hp is added', () => {
    const result = addHitPointsToCreature(defaultState, 0, 0);
    expect(result).toEqual(defaultState);
  });

  it('does nothing to a creature if less than 0 hp is added', () => {
    const result = addHitPointsToCreature(defaultState, 0, -1);
    expect(result).toEqual(defaultState);
  });
});

describe('addArmorClassToCreature', () => {
  it('adds an armor class to a creature that does not already have it', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        {
          ...defaultState.creatures[0],
          armorClass: 10,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Wellby's AC is 10"],
    };

    const result = addArmorClassToCreature(defaultState, 0, 10);
    expect(result).toEqual(expectedState);
  });

  it('overrides the armor class of a creature that already has it', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          armorClass: 20,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's AC is 20"],
    };

    const result = addArmorClassToCreature(defaultState, 1, 20);
    expect(result).toEqual(expectedState);
  });

  it('allows an armor class of 0 to be added to a creature', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        {
          ...defaultState.creatures[0],
          armorClass: 0,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Wellby's AC is 0"],
    };

    const result = addArmorClassToCreature(defaultState, 0, 0);
    expect(result).toEqual(expectedState);
  });

  it('does nothing to a creature if an armor class of less than 0 is added', () => {
    const result = addArmorClassToCreature(defaultState, 0, -1);
    expect(result).toEqual(defaultState);
  });
});

describe('addTemporaryHealthToCreature', () => {
  it('adds temporary health to a creature that does not already have it', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        {
          ...defaultState.creatures[0],
          temporaryHealthPoints: 10,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Wellby has 10 temporary health points'],
    };

    const result = addTemporaryHealthToCreature(defaultState, 0, 10);
    expect(result).toEqual(expectedState);
  });

  it('overrides temporary health for a creature that already has it', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          temporaryHealthPoints: 20,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Goblin #1 has 20 temporary health points'],
    };

    const result = addTemporaryHealthToCreature(defaultState, 1, 20);
    expect(result).toEqual(expectedState);
  });

  it('allows 0 temporary health to be added to a creature', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        {
          ...defaultState.creatures[0],
          temporaryHealthPoints: 0,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Wellby has 0 temporary health points'],
    };

    const result = addTemporaryHealthToCreature(defaultState, 0, 0);
    expect(result).toEqual(expectedState);
  });

  it('does nothing to a creature if less than 0 health is added', () => {
    const result = addTemporaryHealthToCreature(defaultState, 0, -1);
    expect(result).toEqual(defaultState);
  });
});

describe('addInitiativeToCreature', () => {
  it('adds initiative to a creature that does not already have it', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          initiative: undefined,
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          initiative: 10,
          initiativeRoll: null,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's initiative is 10"],
    };

    const result = addInitiativeToCreature(state, 1, 10);
    expect(result).toEqual(expectedState);
  });

  it("adds initiative to a creature who's initiative is currently null", () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          initiative: null,
          initiativeRoll: null,
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          initiative: 10,
          initiativeRoll: null,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's initiative is 10"],
    };

    const result = addInitiativeToCreature(state, 1, 10);
    expect(result).toEqual(expectedState);
  });

  it("modifies a creature's initiative", () => {
    const result = addInitiativeToCreature(defaultState, 1, 30);
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          initiative: 30,
          initiativeRoll: null,
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ["Goblin #1's initiative is 30"],
    };
    expect(result).toEqual(expectedState);
  });

  it('does nothing to a creature if it is active', () => {
    const state: Battle = {
      ...defaultState,
      activeCreature: 0,
    };

    const result = addInitiativeToCreature(state, 0, 10);
    expect(result).toEqual(state);
  });
});

describe('lockCreature', () => {
  it('adds an aria announcement for a single creature when it is locked', () => {
    const result = lockCreature(defaultState, 0);
    expect(result.ariaAnnouncements).toContain('Wellby locked');
  });

  it('adds an aria announcement for multiple selected creatures when one is locked', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = lockCreature(state, 0);
    expect(result.ariaAnnouncements).toContain('Wellby and 2 others locked');
  });
});

describe('unlockCreature', () => {
  it('adds an aria announcement for a single creature when it is unlocked', () => {
    const result = unlockCreature(defaultState, 0);
    expect(result.ariaAnnouncements).toContain('Wellby unlocked');
  });

  it('adds an aria announcement for multiple selected creatures when one is unlocked', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = unlockCreature(state, 0);
    expect(result.ariaAnnouncements).toContain('Wellby and 2 others unlocked');
  });
});

describe('showCreature', () => {
  it('adds an aria announcement for a single creature when it is shown to Players', () => {
    const result = showCreature(defaultState, 0);
    expect(result.ariaAnnouncements).toContain('Wellby shown to Players');
  });

  it('adds an aria announcement for multiple selected creatures when one is shown to Players', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = showCreature(state, 0);
    expect(result.ariaAnnouncements).toContain('Wellby and 2 others shown to Players');
  });
});

describe('hideCreature', () => {
  it('adds an aria announcement for a single creature when it is hidden from Players', () => {
    const result = hideCreature(defaultState, 0);
    expect(result.ariaAnnouncements).toContain('Wellby hidden from Players');
  });

  it('adds an aria announcement for multiple selected creatures when one is hidden from Players', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = hideCreature(state, 0);
    expect(result.ariaAnnouncements).toContain('Wellby and 2 others hidden from Players');
  });
});

describe('showCreatureHitPoints', () => {
  it('adds an aria announcement for a single creature when its HP is shown to Players', () => {
    const result = showCreatureHitPoints(defaultState, 0);
    expect(result.ariaAnnouncements).toContain("Wellby's hit points are shown to Players");
  });

  it("adds an aria announcement for multiple selected creatures when one's HP is shown to Players", () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = showCreatureHitPoints(state, 0);
    expect(result.ariaAnnouncements).toContain(
      "Wellby's and 2 others' hit points are shown to Players",
    );
  });
});

describe('hideCreatureHitPoints', () => {
  it('adds an aria announcement for a single creature when its HP is hidden from Players', () => {
    const result = hideCreatureHitPoints(defaultState, 0);
    expect(result.ariaAnnouncements).toContain("Wellby's hit points are hidden from Players");
  });

  it("adds an aria announcement for multiple selected creatures when one's HP is hidden from Players", () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        {
          ...defaultState.creatures[2],
          selected: true,
        },
      ],
    };
    const result = hideCreatureHitPoints(state, 0);
    expect(result.ariaAnnouncements).toContain(
      "Wellby's and 2 others' hit points are hidden from Players",
    );
  });
});

describe('resetCreatures', () => {
  it("resets a creature's id, initiative, notes and conditions", () => {
    const creature = partialCreature({
      name: 'Goblin',
      healthPoints: 10,
      maxHealthPoints: 10,
      initiative: 13,
      initiativeRoll: { result: 13 },
      initiativeTieBreaker: 1,
      id: 1,
      alive: true,
      notes: [{ text: 'Exhaustion', appliedAtRound: 1, appliedAtSeconds: 6 }],
      conditions: [
        {
          text: 'Exhaustion',
          appliedAtRound: 1,
          appliedAtSeconds: 6,
        },
      ],
      locked: true,
    });
    const expectedCreature = {
      ...creature,
      initiative: undefined,
      initiativeRoll: undefined,
      initiativeTieBreaker: null,
      id: 0,
      notes: [{ text: 'Exhaustion', appliedAtRound: 0, appliedAtSeconds: 0 }],
      conditions: [
        {
          text: 'Exhaustion',
          appliedAtRound: 0,
          appliedAtSeconds: 0,
        },
      ],
    };
    const result = resetCreature(0, creature);
    expect(result).toEqual(expectedCreature);
  });
});

describe('isCreatureStable', () => {
  it('returns true if the creature is alive on 0 HP', () => {
    const creature = {
      alive: true,
      healthPoints: 0,
      conditions: [],
    };

    expect(isCreatureStable(creature)).toBe(true);
  });

  it('returns true if the creature is alive without HP but is unconscious', () => {
    const creature = {
      alive: true,
      conditions: [
        {
          text: 'Unconscious',
        },
      ],
    };

    expect(isCreatureStable(creature)).toBe(true);
  });

  it('returns false if the creature is alive but is unconscious', () => {
    const creature = {
      alive: true,
      healthPoints: 1,
      conditions: [
        {
          text: 'Unconscious',
        },
      ],
    };

    expect(isCreatureStable(creature)).toBe(false);
  });

  it('returns false if the creature is alive and conscious', () => {
    const creature = {
      alive: true,
      healthPoints: 1,
      conditions: [],
    };

    expect(isCreatureStable(creature)).toBe(false);
  });

  it('returns false if the creature is alive without HP and conscious', () => {
    const creature = {
      alive: true,
      conditions: [],
    };

    expect(isCreatureStable(creature)).toBe(false);
  });

  it('returns false if the creature is dead', () => {
    const creature = {
      alive: false,
      healthPoints: 0,
      conditions: [],
    };

    expect(isCreatureStable(creature)).toBe(false);
  });
});

describe('addTotalSpellSlots', () => {
  it('adds a total number of spell slots for a specific level to a creature', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          totalSpellSlots: {
            '1st': 4,
          },
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Goblin #1 has 4 1st level spell slots'],
    };

    const result = addTotalSpellSlots(defaultState, 1, '1st', 4);
    expect(result).toEqual(expectedState);
  });

  it('overrides the previous total number of spell slots for a specific level', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          totalSpellSlots: {
            '1st': 4,
          },
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          totalSpellSlots: {
            '1st': 2,
          },
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Goblin #1 has 2 1st level spell slots'],
    };

    const result = addTotalSpellSlots(state, 1, '1st', 2);
    expect(result).toEqual(expectedState);
  });

  it('maintains existing spell slots when adding a new level to a creature', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          totalSpellSlots: {
            '1st': 4,
          },
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          totalSpellSlots: {
            '1st': 4,
            '2nd': 3,
          },
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Goblin #1 has 3 2nd level spell slots'],
    };

    const result = addTotalSpellSlots(state, 1, '2nd', 3);
    expect(result).toEqual(expectedState);
  });

  it('sets the corresponding used spell slot value if the total spell slots for the same level is reduced below the current value', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          usedSpellSlots: {
            '1st': 4,
            '2nd': 3,
          },
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          usedSpellSlots: {
            '1st': 3,
            '2nd': 3,
          },
          totalSpellSlots: {
            '1st': 3,
          },
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Goblin #1 has 3 1st level spell slots'],
    };

    const result = addTotalSpellSlots(state, 1, '1st', 3);
    expect(result).toEqual(expectedState);
  });

  it('does not modify the corresponding used spell slot value if the total spell slots for the same level is reduced but remains above the current value', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          usedSpellSlots: {
            '1st': 2,
            '2nd': 3,
          },
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          usedSpellSlots: {
            '1st': 2,
            '2nd': 3,
          },
          totalSpellSlots: {
            '1st': 3,
          },
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Goblin #1 has 3 1st level spell slots'],
    };

    const result = addTotalSpellSlots(state, 1, '1st', 3);
    expect(result).toEqual(expectedState);
  });

  it.each<[SpellLevel]>([
    ['1st'],
    ['2nd'],
    ['3rd'],
    ['4th'],
    ['5th'],
    ['6th'],
    ['7th'],
    ['8th'],
    ['9th'],
  ])(
    'does nothing if the total value is above the maximum allowed for %p level',
    (level: SpellLevel) => {
      const max = maxSpellSlots[level];
      const result = addTotalSpellSlots(defaultState, 1, level, max + 1);
      expect(result).toEqual(defaultState);
    },
  );

  it('does nothing if the total value is less than 0', () => {
    const result = addTotalSpellSlots(defaultState, 1, '1st', -1);
    expect(result).toEqual(defaultState);
  });

  it('does nothing if the spell slot level is not valid', () => {
    const result = addTotalSpellSlots(defaultState, 1, 'nth', 1);
    expect(result).toEqual(defaultState);
  });
});

describe('addUsedSpellSlots', () => {
  it('adds a used number of spell slots for a specific level to a creature', () => {
    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          usedSpellSlots: {
            '1st': 1,
          },
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Goblin #1 has used 1 1st level spell slots'],
    };

    const result = addUsedSpellSlots(defaultState, 1, '1st', 1);
    expect(result).toEqual(expectedState);
  });

  it('overrides the previous used number of spell slots for a specific level', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          usedSpellSlots: {
            '1st': 4,
          },
        },
        defaultState.creatures[2],
      ],
    };

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          usedSpellSlots: {
            '1st': 2,
          },
        },
        defaultState.creatures[2],
      ],
      ariaAnnouncements: ['Goblin #1 has used 2 1st level spell slots'],
    };

    const result = addUsedSpellSlots(state, 1, '1st', 2);
    expect(result).toEqual(expectedState);
  });

  it.each<[SpellLevel]>([
    ['1st'],
    ['2nd'],
    ['3rd'],
    ['4th'],
    ['5th'],
    ['6th'],
    ['7th'],
    ['8th'],
    ['9th'],
  ])(
    'does nothing if the used value is above the total value for %p level',
    (level: SpellLevel) => {
      const max = maxSpellSlots[level];
      const result = addUsedSpellSlots(defaultState, 1, level, max + 1);
      expect(result).toEqual(defaultState);
    },
  );

  it.each<[SpellLevel]>([
    ['1st'],
    ['2nd'],
    ['3rd'],
    ['4th'],
    ['5th'],
    ['6th'],
    ['7th'],
    ['8th'],
    ['9th'],
  ])('does nothing if the used value is above the maximum allowed for %p level', (level) => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          totalSpellSlots: {
            [level]: 0,
          },
        },
        defaultState.creatures[2],
      ],
    };
    const result = addUsedSpellSlots(state, 1, level, 1);
    expect(result).toEqual(state);
  });

  it('does nothing if the used value is less than 0', () => {
    const result = addUsedSpellSlots(defaultState, 1, '1st', -1);
    expect(result).toEqual(defaultState);
  });

  it('does nothing if the spell slot level is not valid', () => {
    const result = addUsedSpellSlots(defaultState, 1, 'nth', 1);
    expect(result).toEqual(defaultState);
  });
});

describe('Alias', () => {
  it('numbers an Alias like the name when created with a number', () => {
    const creature = createCreature(1, {
      name: 'Ghost',
      alias: 'Glowing shape',
      number: 2,
      initiative: { result: null },
      healthPoints: null,
    });
    expect(creature.name).toBe('Ghost #2');
    expect(creature.alias).toBe('Glowing shape #2');
  });

  it('has no Alias unless one is given', () => {
    const creature = createCreature(1, {
      name: 'Ghost',
      alias: '  ',
      initiative: { result: null },
      healthPoints: null,
    });
    expect(creature.alias).toBeNull();
  });

  it('sets an Alias, trimmed', () => {
    const result = setAlias(defaultState, 1, '  Glowing shape ');
    expect(result.creatures[1].alias).toBe('Glowing shape');
    expect(result.ariaAnnouncements).toEqual(["Goblin #1's alias is Glowing shape"]);
  });

  it('clears an Alias set to nothing', () => {
    const aliased = setAlias(defaultState, 1, 'Glowing shape');
    const result = setAlias(aliased, 1, '');
    expect(result.creatures[1].alias).toBeNull();
    expect(result.ariaAnnouncements).toContain("Goblin #1's alias is cleared");
  });
});
