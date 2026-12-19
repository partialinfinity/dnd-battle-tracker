import {
  addLegendaryAction,
  legendaryCues,
  skipLegendaryCue,
  changeLegendaryAction,
  setLegendaryActionsUsed,
  setLegendaryPool,
  setLegendaryResistance,
  setLegendaryResistanceUsed,
  takeBackLegendaryAction,
  takeLegendaryAction,
} from './LegendaryManager';
import { removeSpell, undoRemoval } from './SpellsAndAbilitiesManager';
import { nextInitiative, previousInitiative } from './InitiativeManager';
import { removeCreature } from './CreatureListManager';
import defaultState from '../../test/fixtures/battle';
import type { Battle, Creature, LegendaryAction } from '../domain/types';

function lichWith(creature: Partial<Creature>): Battle {
  return {
    ...defaultState,
    round: 0,
    creatures: defaultState.creatures.map((c) => (c.id === 1 ? { ...c, ...creature } : c)),
  };
}

const lich = (battle: Battle) => battle.creatures.find(({ id }) => id === 1)!;

const action = (fields: Partial<LegendaryAction> = {}): LegendaryAction => ({
  id: 2,
  name: 'Paralyzing Touch',
  usedAs: 'legendaryAction',
  cost: 2,
  oncePerTurn: false,
  ...fields,
});

const legendary = (fields: Partial<LegendaryAction> = {}, used = 0) =>
  lichWith({
    spellsAndAbilities: [action(fields)],
    legendaryActions: { total: 3, used },
    entryIdCount: 3,
  });

describe('addLegendaryAction', () => {
  it('adds one, under the next id, and a pool of 3 with the first', () => {
    const battle = addLegendaryAction(lichWith({ entryIdCount: 5 }), 1, {
      name: ' Disrupt Life ',
      cost: 3,
      oncePerTurn: true,
      description: 'Necrotic.',
      srdMonster: 'lich',
    });
    expect(lich(battle).spellsAndAbilities).toEqual([
      {
        id: 5,
        name: 'Disrupt Life',
        usedAs: 'legendaryAction',
        cost: 3,
        oncePerTurn: true,
        description: 'Necrotic.',
        srdMonster: 'lich',
      },
    ]);
    expect(lich(battle).legendaryActions).toEqual({ total: 3, used: 0 });
    expect(lich(battle).entryIdCount).toBe(6);
    expect(battle.ariaAnnouncements).toEqual(['added Legendary Action Disrupt Life to Goblin #1']);
  });

  it('keeps the pool it has, and adds a spell with its SRD link and level', () => {
    const battle = addLegendaryAction(legendary({}, 1), 1, {
      name: 'Fireball',
      cost: 1,
      oncePerTurn: false,
      srdSpell: 'fireball',
      level: 3,
    });
    expect(lich(battle).spellsAndAbilities?.[1]).toEqual({
      id: 3,
      name: 'Fireball',
      usedAs: 'legendaryAction',
      cost: 1,
      oncePerTurn: false,
      spell: { srdSpell: 'fireball', level: 3 },
    });
    expect(lich(battle).legendaryActions).toEqual({ total: 3, used: 1 });
  });

  it.each([
    ['a blank name', { name: ' ', cost: 1, oncePerTurn: false }],
    ['a cost of 4', { name: 'Wail', cost: 4, oncePerTurn: false }],
    ['a cost of 0', { name: 'Wail', cost: 0, oncePerTurn: false }],
    ['no once setting', { name: 'Wail', cost: 1 }],
    ['the name of one it has', { name: 'paralyzing touch', cost: 1, oncePerTurn: false }],
    ['a level of 10', { name: 'Wail', cost: 1, oncePerTurn: false, level: 10 }],
  ])('does nothing for %s', (_, draft) => {
    const battle = legendary();
    expect(addLegendaryAction(battle, 1, draft as never)).toBe(battle);
  });
});

describe('takeLegendaryAction', () => {
  it('spends its cost from the pool', () => {
    const battle = takeLegendaryAction(legendary(), 1, 2);
    expect(lich(battle).legendaryActions).toEqual({ total: 3, used: 2 });
    expect(lich(battle).spellsAndAbilities).toEqual([action()]);
  });

  it('does nothing when the pool cannot pay', () => {
    const battle = legendary({}, 2);
    expect(takeLegendaryAction(battle, 1, 2)).toBe(battle);
  });

  it('marks a once-a-turn action, and taking it again undoes the use', () => {
    const used = takeLegendaryAction(legendary({ oncePerTurn: true }), 1, 2);
    expect(lich(used).spellsAndAbilities).toEqual([
      action({ oncePerTurn: true, usedThisTurn: true }),
    ]);
    const undone = takeLegendaryAction(used, 1, 2);
    expect(lich(undone).legendaryActions).toEqual({ total: 3, used: 0 });
    expect(lich(undone).spellsAndAbilities).toEqual([action({ oncePerTurn: true })]);
  });
});

describe('Turn order', () => {
  /** Next turn until it is the Lich's (id 1, second by initiative). */
  function toLichsTurn(battle: Battle) {
    let state = nextInitiative(battle);
    while (state.turn !== 1) state = nextInitiative(state);
    return state;
  }

  const spent = () => legendary({ oncePerTurn: true, usedThisTurn: true }, 3);

  it("refills the pool and clears the marks when Next turn starts the Creature's turn", () => {
    const battle = toLichsTurn(spent());
    expect(lich(battle).legendaryActions).toEqual({ total: 3, used: 0 });
    expect(lich(battle).spellsAndAbilities).toEqual([action({ oncePerTurn: true })]);
  });

  it('refills for a Creature down at 0 hit points too', () => {
    const down = {
      ...spent(),
      creatures: spent().creatures.map((c) => (c.id === 1 ? { ...c, healthPoints: 0 } : c)),
    };
    expect(lich(toLichsTurn(down)).legendaryActions).toEqual({ total: 3, used: 0 });
  });

  it("refills nothing on another Creature's turn, and Back undoes nothing", () => {
    const afterItsTurn = nextInitiative(setLegendaryActionsUsed(toLichsTurn(spent()), 1, 3));
    expect(lich(afterItsTurn).legendaryActions).toEqual({ total: 3, used: 3 });
    const refilled = toLichsTurn(spent());
    const spentAgain = setLegendaryActionsUsed(refilled, 1, 2);
    expect(lich(previousInitiative(spentAgain)).legendaryActions).toEqual({ total: 3, used: 2 });
  });

  it('leaves Legendary Resistance spent', () => {
    const resisting = {
      ...spent(),
      creatures: spent().creatures.map((c) =>
        c.id === 1 ? { ...c, legendaryResistance: { total: 3, used: 1 } } : c,
      ),
    };
    expect(lich(toLichsTurn(resisting)).legendaryResistance).toEqual({ total: 3, used: 1 });
  });
});

describe('Counters', () => {
  it('sets the pool size from 1 to 9, keeping no more used than it has', () => {
    const battle = setLegendaryPool(legendary({}, 3), 1, 2);
    expect(lich(battle).legendaryActions).toEqual({ total: 2, used: 2 });
    expect(setLegendaryPool(battle, 1, 10)).toBe(battle);
    expect(setLegendaryPool(battle, 1, 0)).toBe(battle);
  });

  it('sets used Legendary Actions within the pool', () => {
    const battle = setLegendaryActionsUsed(legendary(), 1, 1);
    expect(lich(battle).legendaryActions).toEqual({ total: 3, used: 1 });
    expect(setLegendaryActionsUsed(battle, 1, 4)).toBe(battle);
  });

  it('sets Legendary Resistance from 0, which takes it away, to 9', () => {
    const resisting = setLegendaryResistance(lichWith({}), 1, 3);
    expect(lich(resisting).legendaryResistance).toEqual({ total: 3, used: 0 });
    const used = setLegendaryResistanceUsed(resisting, 1, 2);
    expect(lich(used).legendaryResistance).toEqual({ total: 3, used: 2 });
    expect(lich(setLegendaryResistance(used, 1, 1)).legendaryResistance).toEqual({
      total: 1,
      used: 1,
    });
    expect(lich(setLegendaryResistance(used, 1, 0)).legendaryResistance).toBeNull();
    expect(setLegendaryResistance(used, 1, 10)).toBe(used);
    expect(setLegendaryResistanceUsed(used, 1, 4)).toBe(used);
  });
});

describe('Changing and removing', () => {
  it('changes its cost, once setting and description', () => {
    const battle = changeLegendaryAction(legendary(), 1, 2, {
      cost: 1,
      oncePerTurn: true,
      description: 'Paralyzes.',
    });
    expect(lich(battle).spellsAndAbilities).toEqual([
      action({ cost: 1, oncePerTurn: true, description: 'Paralyzes.' }),
    ]);
    expect(changeLegendaryAction(battle, 1, 2, { cost: 5, oncePerTurn: true })).toBe(battle);
  });

  it('clears its mark when it is no longer once a turn', () => {
    const marked = legendary({ oncePerTurn: true, usedThisTurn: true });
    const battle = changeLegendaryAction(marked, 1, 2, { cost: 2, oncePerTurn: false });
    expect(lich(battle).spellsAndAbilities).toEqual([action()]);
  });

  it('is removed and put back by its id', () => {
    const removed = removeSpell(legendary(), 1, 2);
    expect(lich(removed).spellsAndAbilities).toEqual([]);
    expect(lich(undoRemoval(removed, 1, 2)).spellsAndAbilities).toEqual([action()]);
  });

  it('takes the pool away with the last Legendary Action, and Undo brings it back', () => {
    const removed = removeSpell(legendary({}, 2), 1, 2);
    expect(lich(removed).legendaryActions).toBeNull();
    expect(lich(undoRemoval(removed, 1, 2)).legendaryActions).toEqual({ total: 3, used: 2 });
  });
});

describe('Legendary Action cue', () => {
  /** Wellby's turn in round 1, with the Lich (creature 1) legendary. */
  const wellbysTurn = (
    fields: Partial<LegendaryAction> = {},
    used = 0,
    lich: Partial<Creature> = {},
  ) => {
    const state = legendary(fields, used);
    return {
      ...state,
      round: 1,
      activeCreature: 0,
      creatures: state.creatures.map((c) => (c.id === 1 ? { ...c, ...lich } : c)),
    };
  };
  const cued = (battle: Battle) => legendaryCues(battle).map(({ name }) => name);

  it("cues a Creature with an affordable action during another Creature's turn", () => {
    expect(cued(wellbysTurn())).toEqual(['Goblin #1']);
  });

  it('gives no cue before the Battle starts', () => {
    expect(cued({ ...wellbysTurn(), round: 0, activeCreature: null })).toEqual([]);
  });

  it('gives no cue on its own turn', () => {
    expect(cued({ ...wellbysTurn(), activeCreature: 1 })).toEqual([]);
  });

  it('gives no cue when no action is affordable, or the only one is marked', () => {
    expect(cued(wellbysTurn({}, 2))).toEqual([]);
    expect(cued(wellbysTurn({ oncePerTurn: true, usedThisTurn: true }, 2))).toEqual([]);
  });

  it('gives no cue to a dead Creature, or one down at 0 hit points', () => {
    expect(cued(wellbysTurn({}, 0, { alive: false }))).toEqual([]);
    expect(cued(wellbysTurn({}, 0, { healthPoints: 0, maxHealthPoints: 7 }))).toEqual([]);
  });

  it.each(['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'])(
    'gives no cue to a Creature that is %s',
    (text) => {
      const id = `${text.toLowerCase()}-1`;
      const condition = { id, text, url: '', appliedAtRound: 1, appliedAtSeconds: 0 };
      expect(cued(wellbysTurn({}, 0, { conditions: [condition] }))).toEqual([]);
    },
  );

  it('settles the cue for this turn when Skip is pressed', () => {
    const skipped = skipLegendaryCue(wellbysTurn(), 1);
    expect(cued(skipped)).toEqual([]);
    expect(skipped.legendaryCuesSettled).toEqual([1]);
  });

  it('settles the cue when an action is taken, even if it is taken back', () => {
    const taken = takeLegendaryAction(wellbysTurn({ oncePerTurn: true }), 1, 2);
    expect(cued(taken)).toEqual([]);
    expect(cued(takeLegendaryAction(taken, 1, 2))).toEqual([]);
  });

  it('settles the cue when a crown is spent by hand, but not when one is restored', () => {
    expect(cued(setLegendaryActionsUsed(wellbysTurn(), 1, 1))).toEqual([]);
    expect(setLegendaryActionsUsed(wellbysTurn({}, 1), 1, 0).legendaryCuesSettled).toBeUndefined();
  });

  it('cues a Creature hidden from Players all the same', () => {
    expect(cued(wellbysTurn({}, 0, { shownToPlayers: false }))).toEqual(['Goblin #1']);
  });

  it('gives no cue to the Creature newly highlighted when the Active Creature is removed', () => {
    // Wellby (index 0) is removed: the Lich takes index 0, highlighted without its turn starting.
    expect(cued(removeCreature(wellbysTurn(), 0))).toEqual([]);
  });

  it('cues again when the turn moves, forward or back', () => {
    const skipped = skipLegendaryCue(wellbysTurn(), 1);
    expect(nextInitiative(skipped).legendaryCuesSettled).toBeUndefined();
    expect(previousInitiative(nextInitiative(skipped)).legendaryCuesSettled).toBeUndefined();
  });

  it('forgets a removed Creature', () => {
    const skipped = skipLegendaryCue(wellbysTurn(), 1);
    expect(removeCreature(skipped, 1).legendaryCuesSettled).toEqual([]);
  });

  it('ignores a Skip for a Creature with no cue', () => {
    const state = wellbysTurn({}, 2);
    expect(skipLegendaryCue(state, 1)).toBe(state);
  });

  it('refills every pool as the Battle starts', () => {
    const started = nextInitiative(legendary({ oncePerTurn: true, usedThisTurn: true }, 2));
    expect(lich(started).legendaryActions).toEqual({ total: 3, used: 0 });
  });
});

describe('takeBackLegendaryAction', () => {
  it('gives back a marked action and clears its mark', () => {
    const taken = takeLegendaryAction(legendary({ oncePerTurn: true }), 1, 2);
    const back = takeBackLegendaryAction(taken, 1, 2);
    expect(lich(back).legendaryActions).toEqual({ total: 3, used: 0 });
    expect(lich(back).spellsAndAbilities).toEqual([action({ oncePerTurn: true })]);
  });

  it('does nothing to an action that is not marked', () => {
    const state = legendary({ oncePerTurn: true }, 1);
    expect(takeBackLegendaryAction(state, 1, 2)).toBe(state);
  });
});

describe('Restoring crowns by hand', () => {
  it('clears the marks once fewer crowns are spent than the marked actions cost', () => {
    const taken = takeLegendaryAction(legendary({ oncePerTurn: true }), 1, 2);
    const restored = setLegendaryActionsUsed(taken, 1, 1);
    expect(lich(restored).spellsAndAbilities).toEqual([action({ oncePerTurn: true })]);
    // Taking it again now spends, rather than giving its cost back a second time.
    expect(lich(takeLegendaryAction(restored, 1, 2)).legendaryActions).toEqual({
      total: 3,
      used: 3,
    });
  });

  it('keeps the marks while the spent crowns still cover them', () => {
    const taken = takeLegendaryAction(legendary({ oncePerTurn: true }, 1), 1, 2);
    const restored = setLegendaryActionsUsed(taken, 1, 2);
    expect(lich(restored).spellsAndAbilities).toEqual([
      action({ oncePerTurn: true, usedThisTurn: true }),
    ]);
  });
});
