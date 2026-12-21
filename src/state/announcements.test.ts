import defaultState from '../../test/fixtures/battle';
import { MAX_ANNOUNCEMENTS, addAnnouncements } from './announcements';
import { healCreature, damageCreature } from './CreatureManager';
import { receiveControllerIntent } from './ControllerIntents';
import type { Battle } from '../domain/types';

describe('The Battle keeps only the latest announcements', () => {
  it('after 11 edits, holding the latest 10', () => {
    let battle: Battle = { ...defaultState, ariaAnnouncements: [] };
    const made: string[] = [];
    for (let edit = 1; edit <= 11; edit += 1) {
      battle = edit % 2 ? damageCreature(battle, 1, 1) : healCreature(battle, 1, 1);
      made.push(battle.ariaAnnouncements.at(-1)!);
    }
    expect(battle.ariaAnnouncements).toEqual(made.slice(-MAX_ANNOUNCEMENTS));
  });

  it("however many edits a Controller's intents make", () => {
    const creatures = defaultState.creatures.map((creature) =>
      creature.id === 1 ? { ...creature, controllerId: 'alice' } : creature,
    );
    let battle: Battle = {
      ...defaultState,
      creatures,
      controllers: { alice: { displayName: 'Alice', highWaterMark: 0 } },
    };
    for (let counter = 1; counter <= 100; counter += 1) {
      battle = receiveControllerIntent(battle, 'alice', {
        counter,
        intent: { op: counter % 2 ? 'damage' : 'heal', creatureId: 1, amount: 1 },
      });
    }
    expect(battle.ariaAnnouncements).toHaveLength(MAX_ANNOUNCEMENTS);
  });

  it('adds one line or several', () => {
    const full = Array.from({ length: 10 }, (_, i) => `line ${i}`);
    expect(addAnnouncements(full, 'new')).toEqual([...full.slice(1), 'new']);
    expect(addAnnouncements(['a'], ['b', 'c'])).toEqual(['a', 'b', 'c']);
  });
});
