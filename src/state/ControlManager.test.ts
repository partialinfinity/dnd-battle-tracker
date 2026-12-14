import {
  dismissRelease,
  giveBackControl,
  grantControl,
  releaseControl,
  revokeControl,
  rememberHello,
} from './ControlManager';
import { newBattleState, resetBattle, stopSharing } from './BattleManager';
import { removeCreature } from './CreatureListManager';
import { nextInitiative } from './InitiativeManager';
import type { Battle, Creature } from '../domain/types';

const creature = (id: number, overrides: Partial<Creature> = {}): Creature => ({
  id,
  name: `Creature ${id}`,
  alive: true,
  conditions: [],
  notes: [],
  locked: false,
  shownToPlayers: true,
  hitPointsShownToPlayers: false,
  ...overrides,
});

const battle = (creatures: Creature[], overrides: Partial<Battle> = {}): Battle => ({
  ...newBattleState(),
  creatures,
  creatureIdCount: creatures.length,
  ...overrides,
});

const alice = { playerId: 'alice-id', displayName: 'Alice', highWaterMark: 4 };
const bob = { playerId: 'bob-id', displayName: 'Bob', highWaterMark: 0 };

const controllerOf = (state: Battle, id: number) =>
  state.creatures.find((c) => c.id === id)?.controllerId;

describe('Granting Control', () => {
  it('puts the Player on the Creature, and saves them as a Controller', () => {
    const granted = grantControl(battle([creature(0), creature(1)]), 0, alice);
    expect(controllerOf(granted, 0)).toBe('alice-id');
    expect(controllerOf(granted, 1)).toBeUndefined();
    expect(granted.controllers).toEqual({
      'alice-id': { displayName: 'Alice', highWaterMark: 4 },
    });
  });

  it('lets a Player Control many Creatures', () => {
    const granted = grantControl(
      grantControl(battle([creature(0), creature(1)]), 0, alice),
      1,
      alice,
    );
    expect([controllerOf(granted, 0), controllerOf(granted, 1)]).toEqual(['alice-id', 'alice-id']);
  });

  it('moves Control from another Player, who is no longer saved once they Control nothing', () => {
    const toAlice = grantControl(battle([creature(0)]), 0, alice);
    const toBob = grantControl(toAlice, 0, bob);
    expect(controllerOf(toBob, 0)).toBe('bob-id');
    expect(toBob.controllers).toEqual({ 'bob-id': { displayName: 'Bob', highWaterMark: 0 } });
  });

  it("keeps a saved Controller's high-water mark when granted another Creature", () => {
    const first = grantControl(battle([creature(0), creature(1)]), 0, alice);
    const second = grantControl(first, 1, { ...alice, highWaterMark: 0 });
    expect(second.controllers!['alice-id'].highWaterMark).toBe(4);
  });

  it('does nothing for a Creature that is not there', () => {
    const state = battle([creature(0)]);
    expect(grantControl(state, 7, alice)).toBe(state);
  });
});

describe('Revoking Control', () => {
  it('takes the Player off the Creature, and forgets them once they Control nothing', () => {
    const granted = grantControl(
      grantControl(battle([creature(0), creature(1)]), 0, alice),
      1,
      alice,
    );
    const one = revokeControl(granted, 0);
    expect(controllerOf(one, 0)).toBeNull();
    expect(one.controllers).toHaveProperty('alice-id');
    const none = revokeControl(one, 1);
    expect(none.controllers).toEqual({});
  });
});

describe('A hello from a saved Controller', () => {
  it('updates their saved display name', () => {
    const granted = grantControl(battle([creature(0)]), 0, alice);
    const renamed = rememberHello(granted, {
      playerId: 'alice-id',
      displayName: 'Alicia',
      counter: 0,
    });
    expect(renamed.controllers!['alice-id'].displayName).toBe('Alicia');
  });

  it('raises their high-water mark to the counter it carries, and never lowers it', () => {
    const granted = grantControl(battle([creature(0)]), 0, alice);
    const raised = rememberHello(granted, {
      playerId: 'alice-id',
      displayName: 'Alice',
      counter: 9,
    });
    expect(raised.controllers!['alice-id'].highWaterMark).toBe(9);
    const kept = rememberHello(raised, { playerId: 'alice-id', displayName: 'Alice', counter: 2 });
    expect(kept.controllers!['alice-id'].highWaterMark).toBe(9);
  });

  it('changes nothing for a Player who Controls nothing, or what is already saved', () => {
    const granted = grantControl(battle([creature(0)]), 0, alice);
    expect(rememberHello(granted, { playerId: 'bob-id', displayName: 'Bob', counter: 9 })).toBe(
      granted,
    );
    expect(rememberHello(granted, { playerId: 'alice-id', displayName: 'Alice', counter: 4 })).toBe(
      granted,
    );
  });
});

describe('Control through the life of a Battle', () => {
  it('stays through the turns', () => {
    const state = battle([creature(0, { initiative: 20 }), creature(1, { initiative: 10 })]);
    const started = nextInitiative(nextInitiative(grantControl(state, 1, alice)));
    expect(controllerOf(started, 1)).toBe('alice-id');
    expect(started.controllers).toHaveProperty('alice-id');
  });

  it('goes with a removed Creature', () => {
    const granted = grantControl(battle([creature(0), creature(1)]), 1, alice);
    const removed = removeCreature(granted, 1);
    expect(removed.controllers).toEqual({});
  });

  it('stays on Locked Creatures through Reset Battle, under their new ids, and goes with the rest', () => {
    const state = battle([creature(0), creature(1, { locked: true }), creature(2)]);
    const granted = grantControl(grantControl(state, 1, alice), 2, bob);
    const reset = resetBattle(granted);
    expect(reset.creatures).toHaveLength(1);
    expect(reset.creatures[0]).toEqual(
      expect.objectContaining({ id: 0, controllerId: 'alice-id' }),
    );
    expect(reset.controllers).toEqual({ 'alice-id': { displayName: 'Alice', highWaterMark: 4 } });
  });

  it('is cleared, every bit of it, by Stop Sharing', () => {
    const granted = grantControl(battle([creature(0), creature(1)]), 0, alice);
    const stopped = stopSharing(granted);
    expect(stopped.creatures.map(({ controllerId }) => controllerId ?? null)).toEqual([null, null]);
    expect(stopped.controllers).toEqual({});
  });
});

describe('A release, as the Dungeon Master sees it', () => {
  const released = () =>
    releaseControl(grantControl(battle([creature(0), creature(1)]), 0, alice), 0, 'alice-id');

  it('says who released Control of which Creature', () => {
    expect(released().releases).toEqual({ 0: alice });
  });

  it('gives Control straight back to that Player, and goes', () => {
    const givenBack = giveBackControl(released(), 0, 2);
    expect(controllerOf(givenBack, 0)).toBe('alice-id');
    expect(givenBack.controllers).toEqual({
      'alice-id': { displayName: 'Alice', highWaterMark: 4 },
    });
    expect(givenBack.releases).toEqual({});
  });

  it('gives back with the higher of the release’s mark and what has been heard since', () => {
    expect(giveBackControl(released(), 0, 9).controllers?.['alice-id'].highWaterMark).toBe(9);
  });

  it('goes when dismissed, leaving Control as it is', () => {
    const dismissed = dismissRelease(released(), 0);
    expect(dismissed.releases).toEqual({});
    expect(controllerOf(dismissed, 0)).toBeNull();
  });

  it('goes at the next turn', () => {
    const state = {
      ...released(),
      creatures: released().creatures.map((c, i) => ({ ...c, initiative: 10 - i })),
    };
    expect(nextInitiative(state).releases).toBeUndefined();
  });

  it('goes when the Dungeon Master grants Control of that Creature themselves', () => {
    expect(grantControl(released(), 0, bob).releases).toEqual({});
  });

  it('goes when sharing stops: the Player it names is no one any more', () => {
    expect(stopSharing(released()).releases).toBeUndefined();
  });

  it('goes with its Creature, removed or reset away', () => {
    expect(removeCreature(released(), 0).releases).toEqual({});
    expect(resetBattle(released()).releases).toBeUndefined();
  });

  it('only for its Controller: anyone else changes nothing', () => {
    const state = grantControl(battle([creature(0)]), 0, alice);
    expect(releaseControl(state, 0, 'bob-id')).toBe(state);
  });
});
