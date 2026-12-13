import defaultState from '../../test/fixtures/battle';
import Creatures from './creatures';
import Encounter from './Encounter';
import MissingInitiativeError from './MissingInitiativeError';
import { partialCreature } from '../../test/fixtures/partialCreature';

const droop = partialCreature({
  name: 'Droop',
  initiative: 15,
  healthPoints: 10,
  maxHealthPoints: 10,
  id: 3,
  alive: true,
  conditions: [],
  notes: [],
  shownToPlayers: true,
});

describe('nextTurn', () => {
  it('starts on round 0 with no turn', () => {
    const creatures = new Creatures(defaultState.creatures);
    const encounter = new Encounter(creatures);
    expect(encounter.creatures).toEqual(creatures);
    expect(encounter.round).toBe(0);
    expect(encounter.turn).toBeNull();
  });

  it("advances to the first round and the first creature's turn", () => {
    const creatures = new Creatures(defaultState.creatures);
    const encounter = new Encounter(creatures);
    const nextTurn = encounter.nextTurn();
    expect(nextTurn.creatures).toEqual(creatures);
    expect(nextTurn.round).toBe(1);
    expect(nextTurn.turn).toBe(0);
    expect(nextTurn.turns).toEqual([0]);
  });

  it('sorts creatures by their initiative before advancing to the first turn in a round', () => {
    const creatures = new Creatures([...defaultState.creatures, droop]);
    const encounter = new Encounter(creatures);
    const nextTurn = encounter.nextTurn();

    const expectedCreatures = new Creatures([droop, ...defaultState.creatures]);
    expect(nextTurn.creatures).toEqual(expectedCreatures);
    expect(nextTurn.round).toBe(1);
    expect(nextTurn.turn).toBe(3);
  });

  it("advances to the next creature's turn", () => {
    const creatures = new Creatures(defaultState.creatures);
    const encounter = new Encounter(creatures);
    const nextTurn = encounter.nextTurn().nextTurn();
    expect(nextTurn.creatures).toEqual(creatures);
    expect(nextTurn.round).toBe(1);
    expect(nextTurn.turn).toBe(1);
    expect(nextTurn.turns).toEqual([0, 1]);
  });

  it('sorts creatures by their initiative before advancing to the next turn in a round without going backwards', () => {
    const creatures = new Creatures([...defaultState.creatures, droop]);
    const encounter = new Encounter(creatures, 1, 0, [0]);
    const nextTurn = encounter.nextTurn();

    const expectedCreatures = new Creatures([droop, ...defaultState.creatures]);
    expect(nextTurn.creatures).toEqual(expectedCreatures);
    expect(nextTurn.round).toBe(1);
    expect(nextTurn.turn).toBe(1);
  });

  it('starts at the top of the next round after all creatures have had their turn', () => {
    const creatures = new Creatures(defaultState.creatures);
    const encounter = new Encounter(creatures);
    const nextTurn = encounter.nextTurn().nextTurn().nextTurn().nextTurn();
    expect(nextTurn.creatures).toEqual(creatures);
    expect(nextTurn.round).toBe(2);
    expect(nextTurn.turn).toBe(0);
    expect(nextTurn.turns).toEqual([0]);
  });

  it('advances several rounds', () => {
    const creatures = new Creatures([droop]);
    const encounter = new Encounter(creatures);
    const nextTurn = encounter.nextTurn().nextTurn().nextTurn();

    expect(nextTurn.creatures).toEqual(creatures);
    expect(nextTurn.round).toBe(3);
    expect(nextTurn.turn).toBe(3);
    expect(nextTurn.turns).toEqual([3]);
  });

  test('it does nothing if there are no creatures', () => {
    const creatures = new Creatures([]);
    const encounter = new Encounter(creatures);
    const nextTurn = encounter.nextTurn();
    expect(nextTurn.creatures).toEqual(creatures);
    expect(nextTurn.round).toBe(0);
    expect(nextTurn.turn).toBeNull();
    expect(nextTurn.turns).toEqual([]);
  });

  test('throws an error if a creature is missing initiative', () => {
    expect.assertions(2);
    const creatures = new Creatures([
      ...defaultState.creatures,
      partialCreature({
        name: 'Droop',
        healthPoints: 10,
        maxHealthPoints: 10,
        id: 3,
        alive: true,
        conditions: [],
        notes: [],
      }),
    ]);
    const encounter = new Encounter(creatures);

    let error;
    try {
      encounter.nextTurn();
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(MissingInitiativeError);
    expect((error as MissingInitiativeError).creature).toEqual(creatures.get(3));
  });

  test('throws an error if a creature has an initiative of null', () => {
    expect.assertions(2);
    const creatures = new Creatures([
      ...defaultState.creatures,
      partialCreature({
        name: 'Droop',
        healthPoints: 10,
        maxHealthPoints: 10,
        initiative: null,
        id: 3,
        alive: true,
        conditions: [],
        notes: [],
      }),
    ]);
    const encounter = new Encounter(creatures);

    let error;
    try {
      encounter.nextTurn();
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(MissingInitiativeError);
    expect((error as MissingInitiativeError).creature).toEqual(creatures.get(3));
  });
});

describe('previousTurn', () => {
  const start = () => new Encounter(new Creatures(defaultState.creatures));

  it('does nothing before the battle has started', () => {
    const encounter = start();
    expect(encounter.previousTurn()).toBe(encounter);
  });

  it('steps back to the previous Creature within a round', () => {
    const previous = start().nextTurn().nextTurn().nextTurn().previousTurn();
    expect(previous.round).toBe(1);
    expect(previous.turn).toBe(1);
    expect(previous.turns).toEqual([0, 1]);
  });

  it('steps back from the first Creature of a round to the last one of the round before', () => {
    const previous = start().nextTurn().nextTurn().nextTurn().nextTurn().previousTurn();
    expect(previous.round).toBe(1);
    expect(previous.turn).toBe(2);
    expect(previous.turns).toEqual([0, 1, 2]);
  });

  it('steps back from the first Creature of round 1 to the battle not started', () => {
    const previous = start().nextTurn().previousTurn();
    expect(previous.round).toBe(0);
    expect(previous.turn).toBeNull();
    expect(previous.turns).toEqual([]);
    expect(previous.creatures.count()).toBe(3);
  });

  it('steps back as far as the start, one Creature at a time', () => {
    let encounter = start();
    for (let i = 0; i < 7; i += 1) encounter = encounter.nextTurn();
    const turns: [number, number | null][] = [];
    while (encounter.round > 0) {
      encounter = encounter.previousTurn();
      turns.push([encounter.round, encounter.turn]);
    }
    expect(turns).toEqual([
      [2, 2],
      [2, 1],
      [2, 0],
      [1, 2],
      [1, 1],
      [1, 0],
      [0, null],
    ]);
  });

  it('moves forward again as before after stepping back', () => {
    const forward = start().nextTurn().nextTurn().previousTurn().nextTurn().nextTurn();
    expect(forward.round).toBe(1);
    expect(forward.turn).toBe(2);
    expect(forward.turns).toEqual([0, 1, 2]);
  });

  it('skips Creatures removed from the battle', () => {
    const encounter = start().nextTurn().nextTurn().nextTurn();
    const withoutGoblin = new Encounter(
      new Creatures(defaultState.creatures.filter(({ id }) => id !== 1)),
      encounter.round,
      encounter.turn,
      encounter.turns,
    );
    const previous = withoutGoblin.previousTurn();
    expect(previous.turn).toBe(0);
    expect(previous.turns).toEqual([0]);
  });

  it('leaves out removed Creatures when it rebuilds the round before', () => {
    const encounter = start().nextTurn().nextTurn().nextTurn().nextTurn();
    const withoutGoblin = new Encounter(
      new Creatures(defaultState.creatures.filter(({ id }) => id !== 2)),
      encounter.round,
      encounter.turn,
      encounter.turns,
    );
    const previous = withoutGoblin.previousTurn();
    expect(previous.round).toBe(1);
    expect(previous.turn).toBe(1);
    expect(previous.turns).toEqual([0, 1]);
  });

  it('then takes a Creature added mid-round in its turn', () => {
    const encounter = start().nextTurn().nextTurn().previousTurn();
    const withDroop = new Encounter(
      new Creatures([...defaultState.creatures, { ...droop, initiative: 1 }]),
      encounter.round,
      encounter.turn,
      encounter.turns,
    );
    const turns = [withDroop.nextTurn(), withDroop.nextTurn().nextTurn()].map(({ turn }) => turn);
    expect(turns).toEqual([1, 2]);
    expect(withDroop.nextTurn().nextTurn().nextTurn().turn).toBe(3);
  });
});
