import { applyControllerIntent, receiveControllerIntent } from './ControllerIntents';
import { grantControl, rememberHello, revokeControl } from './ControlManager';
import { newBattleState } from './BattleManager';
import type { Battle, Creature } from '../domain/types';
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
