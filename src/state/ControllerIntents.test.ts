import {
  MAX_CONTROLLED_BYTES,
  applyControllerIntent,
  controlledBytes,
  receiveControllerIntent,
} from './ControllerIntents';
import { removeSpell } from './SpellsAndAbilitiesManager';
import { giveBackControl, grantControl, rememberHello, revokeControl } from './ControlManager';
import { newBattleState } from './BattleManager';
import type { LimitedUse, Battle, Creature } from '../domain/types';
import type { ControllerIntent } from '../sharing/protocol';

const wolf: Creature = {
  id: 0,
  name: 'Wolf',
  alive: true,
  conditions: [],
  notes: [],
  locked: false,
  shownToPlayers: true,
  hitPointsShownToPlayers: false,
  healthPoints: 11,
  maxHealthPoints: 11,
  temporaryHealthPoints: null,
};
const owl: Creature = { ...wolf, id: 1, name: 'Owl', healthPoints: 3, maxHealthPoints: 3 };

const alice = { playerId: 'alice-id', displayName: 'Alice', highWaterMark: 0 };

function battle(): Battle {
  const state = { ...newBattleState(), creatures: [wolf, owl], creatureIdCount: 2 };
  return grantControl(state, 0, alice);
}

const apply = (state: Battle, intent: ControllerIntent) =>
  applyControllerIntent(state, 'alice-id', intent);

const hp = (state: Battle, id: number) => state.creatures.find((c) => c.id === id)?.healthPoints;

describe("A Controller's damage and heal", () => {
  it('damages their Creature as the Dungeon Master would', () => {
    const damaged = applyControllerIntent(battle(), 'alice-id', {
      op: 'damage',
      creatureId: 0,
      amount: 7,
    });
    expect(hp(damaged, 0)).toBe(4);
    expect(hp(damaged, 1)).toBe(3);
  });

  it('has the same knock-on effects: at 0 HP the Creature is unconscious', () => {
    const downed = applyControllerIntent(battle(), 'alice-id', {
      op: 'damage',
      creatureId: 0,
      amount: 20,
    });
    const creature = downed.creatures[0];
    expect(creature.healthPoints).toBe(0);
    expect(creature.alive).toBe(false);
    expect(creature.conditions.map(({ text }) => text)).toEqual(['Unconscious']);
  });

  it('heals their Creature, no higher than its max HP', () => {
    const damaged = applyControllerIntent(battle(), 'alice-id', {
      op: 'damage',
      creatureId: 0,
      amount: 7,
    });
    const healed = applyControllerIntent(damaged, 'alice-id', {
      op: 'heal',
      creatureId: 0,
      amount: 100,
    });
    expect(hp(healed, 0)).toBe(11);
  });

  it("adds up with the Dungeon Master's own edits, in arrival order", () => {
    const state = battle();
    const first = applyControllerIntent(state, 'alice-id', {
      op: 'damage',
      creatureId: 0,
      amount: 2,
    });
    const second = applyControllerIntent(first, 'alice-id', {
      op: 'damage',
      creatureId: 0,
      amount: 3,
    });
    expect(hp(second, 0)).toBe(6);
  });

  it("never touches the Dungeon Master's selection", () => {
    const state = battle();
    const selected = {
      ...state,
      creatures: state.creatures.map((c) => ({ ...c, selected: true })),
    };
    const damaged = applyControllerIntent(selected, 'alice-id', {
      op: 'damage',
      creatureId: 0,
      amount: 1,
    });
    expect(damaged.creatures.map((c) => [c.healthPoints, c.selected])).toEqual([
      [10, true],
      [3, true],
    ]);
  });
});

describe('An intent the Dungeon Master refuses, leaving the Battle as it was', () => {
  const damage = (creatureId: number, amount: unknown) =>
    ({ op: 'damage', creatureId, amount }) as ControllerIntent;

  it.each([
    ['from a Player who Controls nothing', 'bob-id', damage(0, 1)],
    ['for a Creature someone else Controls, or nobody', 'alice-id', damage(1, 1)],
    ['for a Creature that is not there', 'alice-id', damage(7, 1)],
    ['with an op off the closed list', 'alice-id', { op: 'hide', creatureId: 0 }],
    ['with an op named like a built-in', 'alice-id', { op: 'constructor', creatureId: 0 }],
    ['with an op named like toString', 'alice-id', { op: 'toString', creatureId: 0 }],
    ['with no amount', 'alice-id', damage(0, undefined)],
    ['with a zero amount', 'alice-id', damage(0, 0)],
    ['with a negative amount', 'alice-id', damage(0, -3)],
    ['with a fractional amount', 'alice-id', damage(0, 1.5)],
    ['with an amount that is not a number', 'alice-id', damage(0, '7')],
    ['with an amount past a safe integer', 'alice-id', damage(0, 2 ** 53)],
  ])('%s', (_, playerId, intent) => {
    const state = battle();
    expect(applyControllerIntent(state, playerId, intent as ControllerIntent)).toBe(state);
  });

  it('arriving after Revoke Control', () => {
    const revoked = revokeControl(battle(), 0);
    expect(applyControllerIntent(revoked, 'alice-id', damage(0, 7))).toBe(revoked);
  });

  it('arriving after Control moved to another Player', () => {
    const moved = grantControl(battle(), 0, { ...alice, playerId: 'bob-id' });
    expect(applyControllerIntent(moved, 'alice-id', damage(0, 7))).toBe(moved);
  });
});

describe('Replay: an intent with a counter at or below the high-water mark', () => {
  const damage = { op: 'damage', creatureId: 0, amount: 1 } as const;

  it('applies a counter above the mark, and raises the mark to it', () => {
    const state = battle();
    const received = receiveControllerIntent(state, 'alice-id', { counter: 1, intent: damage });
    expect(hp(received, 0)).toBe(10);
    expect(received.controllers!['alice-id'].highWaterMark).toBe(1);
  });

  it('drops the same frame sent again', () => {
    const once = receiveControllerIntent(battle(), 'alice-id', { counter: 1, intent: damage });
    expect(receiveControllerIntent(once, 'alice-id', { counter: 1, intent: damage })).toBe(once);
  });

  it('drops an older counter, arriving late', () => {
    const third = receiveControllerIntent(battle(), 'alice-id', { counter: 3, intent: damage });
    expect(receiveControllerIntent(third, 'alice-id', { counter: 2, intent: damage })).toBe(third);
  });

  it('drops a counter at or below the one a hello carried', () => {
    const helloed = rememberHello(battle(), {
      playerId: 'alice-id',
      displayName: 'Alice',
      counter: 5,
    });
    expect(receiveControllerIntent(helloed, 'alice-id', { counter: 5, intent: damage })).toBe(
      helloed,
    );
  });

  it('drops anything from a Player who Controls nothing, keeping no mark for them', () => {
    const revoked = revokeControl(battle(), 0);
    expect(receiveControllerIntent(revoked, 'alice-id', { counter: 9, intent: damage })).toBe(
      revoked,
    );
  });

  it('spends the counter on an intent that is refused, so it is never tried again', () => {
    const refused = receiveControllerIntent(battle(), 'alice-id', {
      counter: 4,
      intent: { ...damage, creatureId: 1 },
    });
    expect(refused.creatures).toEqual(battle().creatures);
    expect(refused.controllers!['alice-id'].highWaterMark).toBe(4);
  });
});

describe("A Controller's stats and state", () => {
  const wolfIn = (state: Battle) => state.creatures.find(({ id }) => id === 0)!;

  it('sets initiative, and in round 0 the order re-sorts as the Dungeon Master edit does', () => {
    const state = battle();
    const set = apply(
      {
        ...state,
        creatures: state.creatures.map((c) => ({ ...c, initiative: c.id === 0 ? 5 : 10 })),
      },
      { op: 'setInitiative', creatureId: 0, initiative: 18 },
    );
    expect(set.creatures.map(({ name, initiative }) => [name, initiative])).toEqual([
      ['Wolf', 18],
      ['Owl', 10],
    ]);
  });

  it('sets initiative after round 0 without re-sorting, as the Dungeon Master chip does', () => {
    const state = battle();
    const started = {
      ...state,
      round: 1,
      activeCreature: 1,
      creatures: state.creatures.map((c) => ({ ...c, initiative: c.id === 0 ? 5 : 10 })),
    };
    const set = apply(started, { op: 'setInitiative', creatureId: 0, initiative: 18 });
    expect(set.creatures.map(({ name, initiative }) => [name, initiative])).toEqual([
      ['Wolf', 18],
      ['Owl', 10],
    ]);
    expect(set.activeCreature).toBe(1);
  });

  it("doesn't touch initiative ties", () => {
    const state = battle();
    const tied = {
      ...state,
      creatures: state.creatures.map((c) => ({
        ...c,
        initiativeTieBreaker: c.id === 0 ? 3 : null,
      })),
    };
    const set = apply(tied, { op: 'setInitiative', creatureId: 0, initiative: 12 });
    expect(wolfIn(set).initiativeTieBreaker).toBe(3);
  });

  it("can't change the Active Creature's initiative during its turn, as for the Dungeon Master", () => {
    const state = { ...battle(), round: 1, activeCreature: 0 };
    expect(apply(state, { op: 'setInitiative', creatureId: 0, initiative: 3 })).toBe(state);
  });

  it('sets max HP, temp HP and AC as the HP menu and AC chip do', () => {
    let state = apply(battle(), { op: 'setMaxHp', creatureId: 0, maxHp: 20 });
    state = apply(state, { op: 'setTempHp', creatureId: 0, tempHp: 5 });
    state = apply(state, { op: 'setAc', creatureId: 0, ac: 0 });
    const { maxHealthPoints, healthPoints, temporaryHealthPoints, armorClass } = wolfIn(state);
    expect([maxHealthPoints, healthPoints, temporaryHealthPoints, armorClass]).toEqual([
      20, 20, 5, 0,
    ]);
  });

  it('renames a Creature with no Alias, trimmed', () => {
    expect(
      wolfIn(apply(battle(), { op: 'setName', creatureId: 0, name: '  Grey Wolf ' })).name,
    ).toBe('Grey Wolf');
  });

  it('downs and stabilizes their Creature', () => {
    const downed = apply(battle(), { op: 'kill', creatureId: 0 });
    expect([wolfIn(downed).alive, wolfIn(downed).healthPoints]).toEqual([false, 0]);
    const stabilized = apply(downed, { op: 'stabilize', creatureId: 0 });
    expect(wolfIn(stabilized).alive).toBe(true);
  });

  it('downs only their Creature while the Dungeon Master has others selected, and keeps the selection', () => {
    const state = battle();
    const goblins = [
      { ...owl, id: 2, name: 'Goblin #1', selected: true },
      { ...owl, id: 3, name: 'Goblin #2', selected: true },
    ];
    const selecting = { ...state, creatures: [...state.creatures, ...goblins] };
    const downed = apply(selecting, { op: 'kill', creatureId: 0 });
    expect(downed.creatures.map(({ name, alive, selected }) => [name, alive, !!selected])).toEqual([
      ['Wolf', false, false],
      ['Owl', true, false],
      ['Goblin #1', true, true],
      ['Goblin #2', true, true],
    ]);
    const stabilized = apply(downed, { op: 'stabilize', creatureId: 0 });
    expect(stabilized.creatures.filter(({ selected }) => selected)).toHaveLength(2);
  });

  it('marks their Creature’s Reaction used, and restores it, as its chip does', () => {
    const used = apply(battle(), { op: 'setReactionUsed', creatureId: 0, used: true });
    expect(wolfIn(used).reactionUsed).toBe(true);
    const restored = apply(used, { op: 'setReactionUsed', creatureId: 0, used: false });
    expect(wolfIn(restored).reactionUsed).toBe(false);
  });

  it('marks no Reaction of a Creature they do not Control', () => {
    const state = battle();
    expect(apply(state, { op: 'setReactionUsed', creatureId: 1, used: true })).toBe(state);
  });

  it('goes to whoever wrote last', () => {
    const first = apply(battle(), { op: 'setAc', creatureId: 0, ac: 12 });
    const second = apply(first, { op: 'setAc', creatureId: 0, ac: 15 });
    expect(wolfIn(second).armorClass).toBe(15);
  });

  it.each([
    [
      'initiative that is not a whole number',
      { op: 'setInitiative', creatureId: 0, initiative: 1.5 },
    ],
    ['max HP of 0', { op: 'setMaxHp', creatureId: 0, maxHp: 0 }],
    ['temp HP of 0', { op: 'setTempHp', creatureId: 0, tempHp: 0 }],
    ['a negative AC', { op: 'setAc', creatureId: 0, ac: -1 }],
    ['an AC that is not a number', { op: 'setAc', creatureId: 0, ac: '15' }],
    ['a blank name', { op: 'setName', creatureId: 0, name: '   ' }],
    ['a name too long', { op: 'setName', creatureId: 0, name: 'W'.repeat(101) }],
    ['a name that is not text', { op: 'setName', creatureId: 0, name: 7 }],
    ['a Reaction that is neither used nor not', { op: 'setReactionUsed', creatureId: 0, used: 1 }],
  ])('refuses %s, as the form would', (_, intent) => {
    const state = battle();
    expect(apply(state, intent as ControllerIntent)).toBe(state);
  });

  it('refuses temp HP for a Creature with no HP, as the HP menu does', () => {
    const state = battle();
    const noHp = {
      ...state,
      creatures: state.creatures.map((c) => (c.id === 0 ? { ...c, healthPoints: null } : c)),
    };
    expect(apply(noHp, { op: 'setTempHp', creatureId: 0, tempHp: 3 })).toBe(noHp);
  });

  it('refuses a new name for a Creature with an Alias', () => {
    const state = battle();
    const aliased = {
      ...state,
      creatures: state.creatures.map((c) => (c.id === 0 ? { ...c, alias: 'Grey shape' } : c)),
    };
    expect(apply(aliased, { op: 'setName', creatureId: 0, name: 'Grey Wolf' })).toBe(aliased);
  });
});

describe("A Controller's conditions", () => {
  const conditionsOf = (state: Battle, id: number) =>
    state.creatures.find((c) => c.id === id)!.conditions.map(({ text }) => text);

  it('adds a known condition to their Creature, and removes it', () => {
    const added = apply(battle(), { op: 'addCondition', creatureId: 0, condition: 'Poisoned' });
    expect(conditionsOf(added, 0)).toEqual(['Poisoned']);
    const removed = apply(added, { op: 'removeCondition', creatureId: 0, condition: 'Poisoned' });
    expect(conditionsOf(removed, 0)).toEqual([]);
  });

  it.each([
    ['an unknown condition', 'Sleepy'],
    ['a condition that is not text', 7],
    ['a name inherited by every object', 'toString'],
  ])('refuses %s', (_, condition) => {
    const state = battle();
    const intent = { op: 'addCondition', creatureId: 0, condition } as unknown as ControllerIntent;
    expect(apply(state, intent)).toBe(state);
  });

  it('does nothing when adding a condition their Creature already has', () => {
    const added = apply(battle(), { op: 'addCondition', creatureId: 0, condition: 'Poisoned' });
    expect(apply(added, { op: 'addCondition', creatureId: 0, condition: 'Poisoned' })).toBe(added);
  });

  it("does nothing when removing a condition their Creature doesn't have", () => {
    const state = battle();
    expect(apply(state, { op: 'removeCondition', creatureId: 0, condition: 'Poisoned' })).toBe(
      state,
    );
  });

  it('adds to their Creature alone while the Dungeon Master has others selected', () => {
    const state = battle();
    const selecting = {
      ...state,
      creatures: [...state.creatures, { ...owl, id: 2, name: 'Goblin', selected: true }],
    };
    const added = apply(selecting, { op: 'addCondition', creatureId: 0, condition: 'Poisoned' });
    expect(added.creatures.map((c) => [c.name, c.conditions.length, !!c.selected])).toEqual([
      ['Wolf', 1, false],
      ['Owl', 0, false],
      ['Goblin', 0, true],
    ]);
  });
});

describe("A Controller's spellcasting", () => {
  const wolfIn = (state: Battle) => state.creatures.find(({ id }) => id === 0)!;

  it('sets total and used slots for a level', () => {
    let state = apply(battle(), {
      op: 'setTotalSpellSlots',
      creatureId: 0,
      level: '2nd',
      slots: 3,
    });
    state = apply(state, { op: 'setUsedSpellSlots', creatureId: 0, level: '2nd', slots: 1 });
    expect(wolfIn(state).totalSpellSlots).toEqual({ '2nd': 3 });
    expect(wolfIn(state).usedSpellSlots).toEqual({ '2nd': 1 });
  });

  it('adds an ability, which they use and remove by its own id', () => {
    const ability = { name: 'Howl', limit: { type: 'recharge', from: 5 }, total: 1 } as const;
    let state = apply(battle(), { op: 'addAbility', creatureId: 0, ability });
    const howl = {
      id: 0,
      name: 'Howl',
      usedAs: 'limitedUse',
      limit: { type: 'recharge', from: 5 },
      total: 1,
      used: 0,
      spells: [],
    };
    expect(wolfIn(state).spellsAndAbilities).toEqual([howl]);
    state = apply(state, { op: 'setLimitedUseUsed', creatureId: 0, limitedUseId: 0, used: 1 });
    expect(wolfIn(state).spellsAndAbilities).toEqual([{ ...howl, used: 1 }]);
    state = apply(state, { op: 'removeSpell', creatureId: 0, spellId: 0 });
    expect(wolfIn(state).spellsAndAbilities).toEqual([]);
  });

  it('answers a Recharge prompt with the roll their device made, checked to be 1 to 6', () => {
    const howl: LimitedUse = {
      id: 0,
      name: 'Howl',
      usedAs: 'limitedUse',
      limit: { type: 'recharge', from: 5 },
      total: 1,
      used: 1,
      spells: [],
    };
    const prompted = battle();
    const state: Battle = {
      ...prompted,
      creatures: prompted.creatures.map((c) =>
        c.id === 0 ? { ...c, spellsAndAbilities: [howl] } : c,
      ),
      rechargePrompts: [{ creatureId: 0, limitedUseId: 0 }],
    };
    const answer = (roll: unknown) =>
      apply(state, { op: 'answerRecharge', creatureId: 0, limitedUseId: 0, roll: roll as never });
    expect(answer(7)).toBe(state);
    expect(answer('6')).toBe(state);
    expect(wolfIn(answer(6)).spellsAndAbilities).toEqual([{ ...howl, used: 0 }]);
    expect(answer(null).rechargePrompts).toEqual([]);
  });

  it('adds a spell with what they typed about it, changes that, and refuses one too long', () => {
    const draft = { name: 'Bramble', usedAs: 'atWill', description: 'Thorns.' } as const;
    let state = apply(battle(), { op: 'addSpell', creatureId: 0, spell: draft });
    const tooLong = { usedAs: 'atWill', description: 'x'.repeat(1001) } as const;
    expect(apply(state, { op: 'changeSpell', creatureId: 0, spellId: 0, change: tooLong })).toBe(
      state,
    );
    const change = { usedAs: 'atWill', description: 'Thorns, then vines.' } as const;
    state = apply(state, { op: 'changeSpell', creatureId: 0, spellId: 0, change });
    expect(wolfIn(state).spellsAndAbilities).toEqual([
      { id: 0, name: 'Bramble', usedAs: 'atWill', description: 'Thorns, then vines.' },
    ]);
  });

  it('adds a spell, uses it, changes it, and removes it and puts it back, by id', () => {
    const draft = {
      name: ' Hunter’s Mark ',
      usedAs: 'limitedUse',
      level: 1,
      limit: { type: 'perDay' },
      total: 1,
    } as const;
    let state = apply(battle(), { op: 'addSpell', creatureId: 0, spell: draft });
    state = apply(state, {
      op: 'changeSpell',
      creatureId: 0,
      spellId: 0,
      change: { usedAs: 'limitedUse', level: 1, limit: { type: 'perDay' }, total: 2 },
    });
    state = apply(state, { op: 'setLimitedUseUsed', creatureId: 0, limitedUseId: 1, used: 1 });
    const used = {
      id: 1,
      name: 'Hunter’s Mark',
      usedAs: 'limitedUse',
      limit: { type: 'perDay' },
      total: 2,
      used: 1,
      spells: [{ id: 0, name: 'Hunter’s Mark', level: 1 }],
    };
    expect(wolfIn(state).spellsAndAbilities).toEqual([used]);
    state = apply(state, { op: 'removeSpell', creatureId: 0, spellId: 0 });
    expect(wolfIn(state).spellsAndAbilities).toEqual([]);
    state = apply(state, { op: 'undoRemoval', creatureId: 0, spellId: 0 });
    expect(wolfIn(state).spellsAndAbilities).toEqual([used]);
  });

  it.each([
    [
      'more slots than the level has',
      { op: 'setTotalSpellSlots', creatureId: 0, level: '2nd', slots: 4 },
    ],
    ['negative slots', { op: 'setTotalSpellSlots', creatureId: 0, level: '1st', slots: -1 }],
    ['fractional slots', { op: 'setTotalSpellSlots', creatureId: 0, level: '1st', slots: 1.5 }],
    [
      'a level that is not one',
      { op: 'setTotalSpellSlots', creatureId: 0, level: '10th', slots: 1 },
    ],
    [
      'a level named like a built-in',
      { op: 'setUsedSpellSlots', creatureId: 0, level: 'toString', slots: 0 },
    ],
    ['a level that is not text', { op: 'setTotalSpellSlots', creatureId: 0, level: 2, slots: 1 }],
    [
      'more used slots than the total',
      { op: 'setUsedSpellSlots', creatureId: 0, level: '1st', slots: 1 },
    ],
    ['a blank spell', { op: 'addSpell', creatureId: 0, spell: { name: '  ', usedAs: 'atWill' } }],
    [
      'a spell name too long',
      { op: 'addSpell', creatureId: 0, spell: { name: 'S'.repeat(101), usedAs: 'atWill' } },
    ],
    ['a spell that is only its name', { op: 'addSpell', creatureId: 0, spell: 'Shield' }],
    ['no spell', { op: 'addSpell', creatureId: 0 }],
    [
      'a spell used no known way',
      { op: 'addSpell', creatureId: 0, spell: { name: 'Shield', usedAs: 'innate' } },
    ],
    [
      'an SRD link that is not text',
      { op: 'addSpell', creatureId: 0, spell: { name: 'Shield', usedAs: 'atWill', srdSpell: 7 } },
    ],
    [
      'a change to a spell it lacks',
      { op: 'changeSpell', creatureId: 0, spellId: 3, change: { usedAs: 'atWill' } },
    ],
    ['a spell id that is not one', { op: 'removeSpell', creatureId: 0, spellId: '0' }],
    ['a removal it did not make', { op: 'undoRemoval', creatureId: 0, spellId: 0 }],
    [
      'uses for a Limited Use it lacks',
      { op: 'setLimitedUseUsed', creatureId: 0, limitedUseId: 3, used: 0 },
    ],
    [
      'uses per day, an op no longer on the list',
      { op: 'setUsesPerDay', creatureId: 0, spellId: 0, uses: 1 },
    ],
  ])('refuses %s', (_, intent) => {
    const state = battle();
    expect(apply(state, intent as unknown as ControllerIntent)).toBe(state);
  });
});

describe("A Controller's spell uses, out of range", () => {
  const withShield = () =>
    apply(battle(), {
      op: 'addSpell',
      creatureId: 0,
      spell: { name: 'Shield', usedAs: 'limitedUse', limit: { type: 'perDay' }, total: 2 },
    });

  it('refuses more uses per day than 9', () => {
    const state = withShield();
    const change = { usedAs: 'limitedUse', limit: { type: 'perDay' }, total: 10 } as const;
    expect(apply(state, { op: 'changeSpell', creatureId: 0, spellId: 0, change })).toBe(state);
  });

  it('refuses more uses than its uses per day', () => {
    const state = withShield();
    expect(apply(state, { op: 'setLimitedUseUsed', creatureId: 0, limitedUseId: 1, used: 3 })).toBe(
      state,
    );
  });

  it('refuses a spell to a Creature with 50 spells and abilities', () => {
    const spellsAndAbilities = Array.from({ length: 50 }, (_, id) => ({
      id,
      name: `Spell ${id}`,
      usedAs: 'atWill' as const,
    }));
    const full = {
      ...battle(),
      creatures: battle().creatures.map((c) => (c.id === 0 ? { ...c, spellsAndAbilities } : c)),
    };
    const spell = { name: 'Shield', usedAs: 'atWill' } as const;
    expect(apply(full, { op: 'addSpell', creatureId: 0, spell })).toBe(full);
  });
});

describe("A Controller and their Creature's Legendary Actions", () => {
  const legendary = () => ({
    ...battle(),
    creatures: battle().creatures.map((c) =>
      c.id === 0
        ? {
            ...c,
            legendaryActions: { total: 3, used: 0 },
            spellsAndAbilities: [
              {
                id: 0,
                name: 'Tail',
                usedAs: 'legendaryAction' as const,
                cost: 1,
                oncePerTurn: false,
              },
            ],
          }
        : c,
    ),
  });

  it.each([
    ['uses of one', { op: 'setLimitedUseUsed', creatureId: 0, limitedUseId: 0, used: 1 }],
    [
      'a change to one',
      { op: 'changeSpell', creatureId: 0, spellId: 0, change: { usedAs: 'atWill' } },
    ],
    ['removing one', { op: 'removeSpell', creatureId: 0, spellId: 0 }],
  ])('refuses %s', (_, intent) => {
    const state = legendary();
    expect(apply(state, intent as ControllerIntent)).toBe(state);
  });

  it('refuses putting back one the Dungeon Master removed', () => {
    const removed = removeSpell(legendary(), 0, 0);
    expect(apply(removed, { op: 'undoRemoval', creatureId: 0, spellId: 0 })).toBe(removed);
  });
});

describe("A Controller's notes", () => {
  const notesOf = (state: Battle, id: number) =>
    state.creatures.find((c) => c.id === id)!.notes.map(({ id: noteId, text }) => [noteId, text]);
  const withOwlNote = (): Battle => {
    const state = battle();
    const note = { id: 5, text: 'Watching', appliedAtRound: 0, appliedAtSeconds: 0 };
    return {
      ...state,
      creatures: state.creatures.map((c) => (c.id === 1 ? { ...c, notes: [note] } : c)),
    };
  };

  it('adds a note, changes it by its id, and removes it', () => {
    let state = apply(battle(), {
      op: 'addNote',
      creatureId: 0,
      text: 'Hunter’s Mark on Goblin 2',
    });
    expect(notesOf(state, 0)).toEqual([[0, 'Hunter’s Mark on Goblin 2']]);
    state = apply(state, { op: 'updateNote', creatureId: 0, noteId: 0, text: 'Mark moved' });
    expect(notesOf(state, 0)).toEqual([[0, 'Mark moved']]);
    state = apply(state, { op: 'removeNote', creatureId: 0, noteId: 0 });
    expect(notesOf(state, 0)).toEqual([]);
  });

  it("does nothing with another Creature's note id", () => {
    const state = withOwlNote();
    expect(apply(state, { op: 'removeNote', creatureId: 0, noteId: 5 })).toBe(state);
    expect(apply(state, { op: 'updateNote', creatureId: 0, noteId: 5, text: 'Mine' })).toBe(state);
    expect(notesOf(state, 1)).toEqual([[5, 'Watching']]);
  });

  it.each([
    ['a blank note', { op: 'addNote', creatureId: 0, text: ' ' }],
    ['a note too long', { op: 'addNote', creatureId: 0, text: 'N'.repeat(1001) }],
    ['a note that is not text', { op: 'addNote', creatureId: 0, text: { html: '<b>' } }],
    ['a note id that is not a number', { op: 'removeNote', creatureId: 0, noteId: '0' }],
  ])('refuses %s', (_, intent) => {
    const state = apply(battle(), { op: 'addNote', creatureId: 0, text: 'Kept' });
    expect(apply(state, intent as unknown as ControllerIntent)).toBe(state);
  });
});

describe("A Controller's text, up to what their Creatures may hold", () => {
  const bytesOf = (state: Battle) => controlledBytes(state, 'alice-id');
  // The longest note there is, of quote marks, which are sent escaped at 2 bytes each.
  const longestEscapedNote = '"'.repeat(1000);
  const addNote = (state: Battle) =>
    apply(state, { op: 'addNote', creatureId: 0, text: longestEscapedNote });

  // Notes until the next is refused, or 50 if none ever is.
  function withNotesToTheCap(): Battle {
    let state = battle();
    for (let i = 0; i < 50; i += 1) {
      const next = addNote(state);
      if (next === state) break;
      state = next;
    }
    return state;
  }

  it('refuses a note that would take them past it', () => {
    const state = withNotesToTheCap();
    // Notes went in until the next would not fit: about 12 of 2 KB, not all 50.
    expect(state.creatures[0].notes.length).toBeGreaterThan(5);
    expect(state.creatures[0].notes.length).toBeLessThan(20);
    expect(bytesOf(state)).toBeLessThanOrEqual(MAX_CONTROLLED_BYTES);
    expect(addNote(state)).toBe(state);
  });

  it('refuses a spell that would take them past it', () => {
    const spell = { name: 'Bramble', usedAs: 'atWill', description: longestEscapedNote } as const;
    const intent = { op: 'addSpell', creatureId: 0, spell } as const;
    const fresh = battle();
    expect(apply(fresh, intent)).not.toBe(fresh);
    const state = withNotesToTheCap();
    expect(apply(state, intent)).toBe(state);
  });

  it('counts every Creature they Control together', () => {
    const state = grantControl(withNotesToTheCap(), 1, alice);
    expect(apply(state, { op: 'addNote', creatureId: 1, text: longestEscapedNote })).toBe(state);
  });

  it('still removes a note, and still takes damage, once past it', () => {
    // As the Dungeon Master's own notes can leave it.
    const state = battle();
    const notes = Array.from({ length: 40 }, (_, id) => ({
      id,
      text: longestEscapedNote,
      appliedAtRound: 0,
      appliedAtSeconds: 0,
    }));
    const big = { ...state, creatures: [{ ...state.creatures[0], notes }, state.creatures[1]] };
    expect(bytesOf(big)).toBeGreaterThan(MAX_CONTROLLED_BYTES);
    expect(apply(big, { op: 'addNote', creatureId: 0, text: 'More' })).toBe(big);
    expect(
      apply(big, { op: 'removeNote', creatureId: 0, noteId: 0 }).creatures[0].notes,
    ).toHaveLength(39);
    expect(hp(apply(big, { op: 'damage', creatureId: 0, amount: 1 }), 0)).toBe(10);
  });
});

describe("A Controller's text, with nothing hidden in it", () => {
  it.each([
    ['a control character', 'Mark\u0001ed'],
    ['a right-to-left override', 'Wolf \u202ellaH'],
    ['a zero-width space', 'Wo\u200blf'],
    ['a byte order mark', '\ufeffWolf'],
  ])('refuses a note or name with %s', (_, text) => {
    const state = battle();
    expect(apply(state, { op: 'addNote', creatureId: 0, text })).toBe(state);
    expect(apply(state, { op: 'setName', creatureId: 0, name: text })).toBe(state);
  });

  it('refuses one in a spell, however it is nested', () => {
    const state = battle();
    const spell = { name: 'Bramble', usedAs: 'atWill', description: 'Thorns\u0007.' } as const;
    expect(apply(state, { op: 'addSpell', creatureId: 0, spell })).toBe(state);
  });

  it.each([
    ['line breaks and tabs', 'Thorns,\n\tthen vines.\r\n'],
    ['an emoji joined with a zero-width joiner', 'Pack 👨‍👩‍👧'],
    ['accents and other scripts', 'Lobo élfico, 狼'],
  ])('keeps %s', (_, text) => {
    const state = apply(battle(), { op: 'addNote', creatureId: 0, text });
    expect(state.creatures[0].notes.map((note) => note.text)).toEqual([text.trim()]);
  });
});

describe('A Controller releases Control', () => {
  it('ends their Control of the Creature, and drops them once they Control nothing', () => {
    const released = apply(battle(), { op: 'releaseControl', creatureId: 0 });
    expect(released.creatures[0].controllerId).toBeNull();
    expect(released.controllers).toEqual({});
  });

  it('keeps them saved while they still Control another Creature', () => {
    const both = grantControl(battle(), 1, alice);
    const released = apply(both, { op: 'releaseControl', creatureId: 0 });
    expect(released.creatures.map((c) => c.controllerId)).toEqual([null, 'alice-id']);
    expect(Object.keys(released.controllers ?? {})).toEqual(['alice-id']);
  });

  it("changes nothing for a Creature the sender doesn't Control", () => {
    const state = grantControl(battle(), 1, { ...alice, playerId: 'bob-id', displayName: 'Bob' });
    expect(apply(state, { op: 'releaseControl', creatureId: 1 })).toBe(state);
  });

  it('is dropped as a replay once Control is given back, however it is sent again', () => {
    const state = battle();
    const opened = { counter: 7, intent: { op: 'releaseControl', creatureId: 0 } as const };
    const released = receiveControllerIntent(state, 'alice-id', opened);
    const givenBack = giveBackControl(released, 0, 0);
    expect(givenBack.creatures[0].controllerId).toBe('alice-id');
    expect(receiveControllerIntent(givenBack, 'alice-id', opened)).toBe(givenBack);
  });
});
