import random from '../util/random';
import { partialCreature } from '../../test/fixtures/partialCreature';
import defaultState from '../../test/fixtures/battle';
import type { Battle, Creature } from '../domain/types';
import {
  enterInitiative,
  missingInitiative,
  moveInTie,
  rollRemainingInitiative,
  tiePosition,
} from './InitiativeEntry';

vi.mock('../util/random', () => ({ default: vi.fn() }));

const creature = (id: number, name: string, fields: Partial<Creature> = {}) =>
  partialCreature({
    id,
    name,
    alive: true,
    conditions: [],
    notes: [],
    shownToPlayers: true,
    ...fields,
  });

function battle(creatures: Creature[], fields: Partial<Battle> = {}): Battle {
  return { ...defaultState, creatures, ariaAnnouncements: [], ...fields };
}

const names = ({ creatures }: Battle) => creatures.map(({ name }) => name);

describe('missingInitiative', () => {
  it('lists the Creatures with no initiative, in list order', () => {
    const state = battle([
      creature(0, 'Wellby', { initiative: 12 }),
      creature(1, 'Goblin', { initiative: null }),
      creature(2, 'Ogre'),
    ]);
    expect(missingInitiative(state.creatures).map(({ id }) => id)).toEqual([1, 2]);
  });
});

describe('enterInitiative', () => {
  it('sets the initiative and re-sorts the list in round 0', () => {
    const state = battle([
      creature(0, 'Wellby', { initiative: 12 }),
      creature(1, 'Goblin', { initiative: null }),
    ]);
    const result = enterInitiative(state, 1, 18);
    expect(names(result)).toEqual(['Goblin', 'Wellby']);
    expect(result.creatures[0].initiative).toBe(18);
    expect(result.ariaAnnouncements).toEqual(["Goblin's initiative is 18"]);
  });

  it('keeps the list in place once the battle has started', () => {
    const state = battle(
      [creature(0, 'Wellby', { initiative: 12 }), creature(1, 'Goblin', { initiative: 5 })],
      { round: 1, activeCreature: 0 },
    );
    const result = enterInitiative(state, 1, 18);
    expect(names(result)).toEqual(['Wellby', 'Goblin']);
    expect(result.creatures[1].initiative).toBe(18);
  });
});

describe('rollRemainingInitiative', () => {
  it('rolls a d20 plus the modifier for each Creature missing initiative that has one', () => {
    vi.mocked(random).mockReturnValueOnce(0.5).mockReturnValueOnce(0);
    const state = battle([
      creature(0, 'Wellby', { initiative: 12 }),
      creature(1, 'Goblin', { initiative: null, initiativeModifier: 2 }),
      creature(2, 'Ogre', { initiativeModifier: -1 }),
      creature(3, 'Player', { initiative: null }),
    ]);
    const result = rollRemainingInitiative(state);
    const byName = Object.fromEntries(result.creatures.map((c) => [c.name, c.initiative]));
    // 0.5 rolls an 11 on a d20, 0 rolls a 1.
    expect(byName).toEqual({ Wellby: 12, Goblin: 13, Ogre: 0, Player: null });
    expect(names(result)).toEqual(['Goblin', 'Wellby', 'Ogre', 'Player']);
    expect(result.ariaAnnouncements).toEqual(['Rolled initiative for 2 Creatures']);
  });

  it('keeps the roll so the card can show it', () => {
    vi.mocked(random).mockReturnValueOnce(0.5);
    const state = battle([creature(0, 'Goblin', { initiativeModifier: 2 })]);
    const [goblin] = rollRemainingInitiative(state).creatures;
    expect(goblin.initiativeRoll?.result).toBe(13);
    expect(goblin.initiativeRoll?.terms).toBeDefined();
  });

  it('changes nothing when there is nothing to roll', () => {
    const state = battle([creature(0, 'Player')]);
    expect(rollRemainingInitiative(state)).toBe(state);
  });
});

describe('ties', () => {
  const tied = () =>
    battle([
      creature(0, 'Wellby', { initiative: 15 }),
      creature(1, 'Goblin #1', { initiative: 12 }),
      creature(2, 'Goblin #2', { initiative: 12 }),
      creature(3, 'Goblin #3', { initiative: 12 }),
      creature(4, 'Ogre', { initiative: 3 }),
    ]);

  it('places each tied Creature in its group', () => {
    const { creatures } = tied();
    expect(tiePosition(creatures, 0)).toBeNull();
    expect(tiePosition(creatures, 1)).toEqual({ first: true, last: false });
    expect(tiePosition(creatures, 2)).toEqual({ first: false, last: false });
    expect(tiePosition(creatures, 3)).toEqual({ first: false, last: true });
  });

  it('does not count Creatures without initiative as tied', () => {
    const creatures = [creature(0, 'A'), creature(1, 'B')];
    expect(tiePosition(creatures, 0)).toBeNull();
  });

  it('moves a Creature up its tie group', () => {
    const result = moveInTie(tied(), 3, 'up');
    expect(names(result)).toEqual(['Wellby', 'Goblin #1', 'Goblin #3', 'Goblin #2', 'Ogre']);
    expect(result.ariaAnnouncements).toEqual(['Goblin #3 moved up the tie']);
  });

  it('moves a Creature down its tie group', () => {
    const result = moveInTie(tied(), 1, 'down');
    expect(names(result)).toEqual(['Wellby', 'Goblin #2', 'Goblin #1', 'Goblin #3', 'Ogre']);
  });

  it('keeps the order once sorted again', () => {
    const moved = moveInTie(tied(), 3, 'up');
    const again = enterInitiative(moved, 0, 15);
    expect(names(again)).toEqual(['Wellby', 'Goblin #1', 'Goblin #3', 'Goblin #2', 'Ogre']);
  });

  it('does nothing at the edge of the group', () => {
    const state = tied();
    expect(moveInTie(state, 1, 'up')).toBe(state);
    expect(moveInTie(state, 3, 'down')).toBe(state);
    expect(moveInTie(state, 0, 'down')).toBe(state);
  });

  it('keeps the Active Creature once the battle has started', () => {
    const state = { ...tied(), round: 1, activeCreature: 2 };
    const result = moveInTie(state, 2, 'up');
    expect(result.creatures[result.activeCreature as number].name).toBe('Goblin #2');
    expect(result.activeCreature).toBe(1);
  });
});
