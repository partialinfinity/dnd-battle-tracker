import { heardPlayers } from './heardPlayers';
import { MAX_ROSTER_PLAYERS } from './roster';
import type { OpenedHello } from './playerMessages';
import defaultState from '../../test/fixtures/battle';
import { grantControl, revokeControl } from '../state/ControlManager';
import { receiveControllerIntent } from '../state/ControllerIntents';
import type { Battle } from '../domain/types';

const hello = (playerId: string, counter = 0, displayName = ''): OpenedHello => ({
  type: 'hello',
  playerId,
  playerKey: `key-${playerId}`,
  counter,
  displayName,
});

const nobody = () => false;

describe('The Players the Dungeon Master has heard from', () => {
  it('forgets the counters of Players the roster drops, keeping a Controller', () => {
    const heard = heardPlayers();
    const isController = (playerId: string) => playerId === 'controller';
    heard.hello(hello('controller', 4), isController);
    const dropped = Array.from({ length: 60 }, (_, i) =>
      heard.hello(hello(`p${i}`, 1), isController),
    ).flat();

    expect(dropped).toEqual(Array.from({ length: 10 }, (_, i) => `p${i}`));
    const others = heard.roster().filter(({ playerId }) => playerId !== 'controller');
    expect(others).toHaveLength(MAX_ROSTER_PLAYERS);
    expect(heard.counter('p0')).toBe(0);
    expect(heard.counter('p59')).toBe(1);
    expect(heard.counter('controller')).toBe(4);
  });

  it("isn't lowered by a replayed older hello", () => {
    const heard = heardPlayers();
    heard.hello(hello('alice', 7), nobody);
    heard.hello(hello('alice', 3), nobody);
    expect(heard.counter('alice')).toBe(7);
  });

  it('is raised by an intent sent after the last hello', () => {
    const heard = heardPlayers();
    heard.hello(hello('alice', 2), nobody);
    heard.intent('alice', 9);
    heard.intent('alice', 5);
    expect(heard.counter('alice')).toBe(9);
  });

  it('starts again for a new Battle ID', () => {
    const heard = heardPlayers();
    heard.hello(hello('alice', 2), nobody);
    heard.clear();
    expect(heard.roster()).toEqual([]);
    expect(heard.counter('alice')).toBe(0);
  });
});

describe('A Controller revoked and granted again', () => {
  it("can't have intents sent after their last hello applied a second time", () => {
    const heard = heardPlayers();
    const grant = (battle: Battle) =>
      grantControl(battle, 1, {
        playerId: 'alice',
        displayName: '',
        highWaterMark: heard.counter('alice'),
      });
    const damage = (counter: number) => ({
      counter,
      intent: { op: 'damage' as const, creatureId: 1, amount: 3 },
    });

    heard.hello(hello('alice', 1), nobody);
    let battle = grant(defaultState);
    for (const counter of [2, 3]) {
      battle = receiveControllerIntent(battle, 'alice', damage(counter));
      heard.intent('alice', counter);
    }
    const target = (b: Battle) => {
      const { controllerId: _, ...creature } = b.creatures.find(({ id }) => id === 1)!;
      return creature;
    };
    const afterTwo = target(battle);
    expect(afterTwo).not.toEqual(target(defaultState));

    battle = grant(revokeControl(battle, 1));
    for (const counter of [2, 3])
      battle = receiveControllerIntent(battle, 'alice', damage(counter));
    expect(target(battle)).toEqual(afterTwo);
  });
});
