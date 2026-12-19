import { answerRecharge, pendingRecharges } from './RechargeManager';
import { nextInitiative, previousInitiative } from './InitiativeManager';
import { removeCreature } from './CreatureListManager';
import { setLimitedUseUsed } from './SpellsAndAbilitiesManager';
import defaultState from '../../test/fixtures/battle';
import type { Battle, Creature, LimitedUse } from '../domain/types';

const breath = (used: number): LimitedUse => ({
  id: 3,
  name: 'Fire Breath',
  usedAs: 'limitedUse',
  limit: { type: 'recharge', from: 5 },
  total: 1,
  used,
  spells: [],
});

const roar = (used: number): LimitedUse => ({
  id: 4,
  name: 'Roar',
  usedAs: 'limitedUse',
  limit: { type: 'perDay' },
  total: 1,
  used,
  spells: [],
});

/** The Battle not started, Goblin #1 (id 1, second in initiative) with these. */
function goblinWith(creature: Partial<Creature>): Battle {
  return {
    ...defaultState,
    round: 0,
    creatures: defaultState.creatures.map((c) => (c.id === 1 ? { ...c, ...creature } : c)),
  };
}

/** Next turn until it is the goblin's. */
function toGoblinsTurn(battle: Battle): Battle {
  let state = nextInitiative(battle);
  while (state.turn !== 1) state = nextInitiative(state);
  return state;
}

const goblin = (battle: Battle) => battle.creatures.find(({ id }) => id === 1)!;
const prompts = (battle: Battle) => pendingRecharges(battle, goblin(battle));

describe('Recharge prompts', () => {
  it("appear for each spent Recharge when Next turn starts the Creature's turn", () => {
    const battle = toGoblinsTurn(goblinWith({ spellsAndAbilities: [breath(1), roar(1)] }));
    expect(prompts(battle).map(({ name }) => name)).toEqual(['Fire Breath']);
  });

  it('appear for nothing still available, and nothing before the Battle starts', () => {
    const ready = goblinWith({ spellsAndAbilities: [breath(0)] });
    expect(prompts(toGoblinsTurn(ready))).toEqual([]);
    expect(prompts(goblinWith({ spellsAndAbilities: [breath(1)] }))).toEqual([]);
  });

  it('appear for no Creature that is dead or down at 0 hit points', () => {
    const dead = goblinWith({ spellsAndAbilities: [breath(1)], alive: false });
    const down = goblinWith({ spellsAndAbilities: [breath(1)], healthPoints: 0 });
    expect(prompts(toGoblinsTurn(dead))).toEqual([]);
    expect(prompts(toGoblinsTurn(down))).toEqual([]);
  });

  it('appear for an Unconscious Creature with hit points', () => {
    const unconscious = goblinWith({
      spellsAndAbilities: [breath(1)],
      conditions: [{ text: 'Unconscious', appliedAtRound: 0, appliedAtSeconds: 0 } as never],
    });
    expect(prompts(toGoblinsTurn(unconscious))).toHaveLength(1);
  });

  it('go when the turn ends, and come back at its next turn while still spent', () => {
    const started = toGoblinsTurn(goblinWith({ spellsAndAbilities: [breath(1)] }));
    const moved = nextInitiative(started);
    expect(prompts(moved)).toEqual([]);
    expect(prompts(toGoblinsTurn(moved))).toHaveLength(1);
  });

  it('go with Back, which starts nothing', () => {
    const started = toGoblinsTurn(goblinWith({ spellsAndAbilities: [breath(1)] }));
    const next = nextInitiative(started);
    expect(prompts(previousInitiative(next))).toEqual([]);
    expect(prompts(previousInitiative(started))).toEqual([]);
  });

  it('stay gone when a Recharge restored by hand is spent again the same turn', () => {
    const started = toGoblinsTurn(goblinWith({ spellsAndAbilities: [breath(1)] }));
    const respent = setLimitedUseUsed(setLimitedUseUsed(started, 1, 3, 0), 1, 3, 1);
    expect(prompts(respent)).toEqual([]);
    expect(respent.rechargePrompts ?? []).toEqual([]);
  });

  it.each(['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned'])(
    'appear for a Creature %s, with hit points',
    (condition) => {
      const held = goblinWith({
        spellsAndAbilities: [breath(1)],
        conditions: [{ text: condition, appliedAtRound: 0, appliedAtSeconds: 0 } as never],
      });
      expect(prompts(toGoblinsTurn(held))).toHaveLength(1);
    },
  );

  it('go when the Recharge is restored by hand, or the Creature is removed', () => {
    const started = toGoblinsTurn(goblinWith({ spellsAndAbilities: [breath(1)] }));
    expect(prompts(setLimitedUseUsed(started, 1, 3, 0))).toEqual([]);
    const removed = removeCreature(started, 1);
    expect(removed.rechargePrompts ?? []).toEqual([]);
  });
});

describe('answerRecharge', () => {
  const started = () => toGoblinsTurn(goblinWith({ spellsAndAbilities: [breath(1)] }));

  it('restores the Recharge on a roll of its number or more', () => {
    const battle = answerRecharge(started(), 1, 3, 5);
    expect(goblin(battle).spellsAndAbilities).toEqual([breath(0)]);
    expect(prompts(battle)).toEqual([]);
    expect(battle.ariaAnnouncements.at(-1)).toBe('Fire Breath recharged on a 5');
  });

  it('leaves it spent on a lower roll, and the prompt answered', () => {
    const battle = answerRecharge(started(), 1, 3, 4);
    expect(goblin(battle).spellsAndAbilities).toEqual([breath(1)]);
    expect(prompts(battle)).toEqual([]);
    expect(battle.ariaAnnouncements.at(-1)).toBe('Fire Breath not recharged: rolled 4');
  });

  it('dismisses the prompt with Not now, rolling nothing', () => {
    const battle = answerRecharge(started(), 1, 3, null);
    expect(goblin(battle).spellsAndAbilities).toEqual([breath(1)]);
    expect(prompts(battle)).toEqual([]);
  });

  it.each([0, 7, 2.5, '6'])('ignores a roll of %s', (roll) => {
    const battle = started();
    expect(answerRecharge(battle, 1, 3, roll as never)).toBe(battle);
  });

  it('ignores an answer once the prompt is answered, so the first settles it', () => {
    const answered = answerRecharge(started(), 1, 3, 2);
    expect(answerRecharge(answered, 1, 3, 6)).toBe(answered);
  });
});
