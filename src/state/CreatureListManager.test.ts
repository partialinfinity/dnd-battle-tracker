import { partialCreature } from '../../test/fixtures/partialCreature';
import type { Battle } from '../domain/types';
import { createCreature } from './CreatureManager';
import {
  removeCreature,
  addCreature,
  getCreatureList,
  unselectAll,
  type NewCreature,
} from './CreatureListManager';
import defaultState from '../../test/fixtures/battle';

vi.mock('./CreatureManager');

// createCreature is mocked, so these inputs only travel through addCreature.
const creatureInput = (fields: object) => fields as NewCreature;

beforeEach(() => {
  vi.mocked(createCreature).mockClear();
});

describe('removeCreature', () => {
  it('returns the new state when the battle has not yet started', () => {
    const expected: Battle = {
      ...defaultState,
      creatures: [defaultState.creatures[0], defaultState.creatures[2]],
      ariaAnnouncements: ['creature removed from battle'],
    };

    const result = removeCreature(defaultState, 1);
    expect(result).toEqual(expected);
  });

  it('returns the new state when the first creature is active', () => {
    const state: Battle = {
      ...defaultState,
      activeCreature: 0,
    };

    const expected = {
      ...state,
      creatures: [state.creatures[0], state.creatures[2]],
      ariaAnnouncements: ['creature removed from battle'],
    };
    const result = removeCreature(state, 1);
    expect(result).toEqual(expected);
  });

  it('returns the new state when the creature before the active creature is removed', () => {
    const state: Battle = {
      ...defaultState,
      activeCreature: 1,
    };

    const expected = {
      ...state,
      creatures: [state.creatures[1], state.creatures[2]],
      activeCreature: 0,
      ariaAnnouncements: ['creature removed from battle'],
    };
    const result = removeCreature(state, 0);
    expect(result).toEqual(expected);
  });

  it('returns the new state when the active creature is removed', () => {
    const state: Battle = {
      ...defaultState,
      activeCreature: 1,
    };

    const expected = {
      ...state,
      creatures: [state.creatures[0], state.creatures[2]],
      ariaAnnouncements: ['creature removed from battle'],
    };
    const result = removeCreature(state, 1);
    expect(result).toEqual(expected);
  });

  it('returns the new state when the creature after the active creature is removed', () => {
    const state: Battle = {
      ...defaultState,
      activeCreature: 1,
    };

    const expected = {
      ...state,
      creatures: [state.creatures[0], state.creatures[1]],
      ariaAnnouncements: ['creature removed from battle'],
    };
    const result = removeCreature(state, 2);
    expect(result).toEqual(expected);
  });

  it('returns the new state when the last creature is removed', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [defaultState.creatures[0]],
      activeCreature: 0,
    };
    const expected = {
      ...state,
      creatures: [],
      activeCreature: null,
      ariaAnnouncements: ['creature removed from battle'],
    };
    const result = removeCreature(state, 0);
    expect(result).toEqual(expected);
  });

  it('returns the current state if it is not valid', () => {
    const state = { not: 'valid' } as unknown as Battle;
    const result = removeCreature(state, 0);
    expect(result).toEqual(state);
  });
});

describe('addCreature', () => {
  it('creates a creature, adds it to the list and increments relevant counts', () => {
    const creature = creatureInput({
      name: 'name',
      initiative: () => 9,
      healthPoints: () => 10,
    });

    const createdCreature = partialCreature({
      name: 'name',
      initiative: 9,
      healthPoints: 10,
      maxHealthPoints: 10,
      id: 3,
      alive: true,
      conditions: [],
      notes: [],
    });

    vi.mocked(createCreature).mockReturnValue(createdCreature);

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        defaultState.creatures[1],
        defaultState.creatures[2],
        createdCreature,
      ],
      creatureIdCount: 4,
      ariaAnnouncements: ['name added'],
    };

    expect(addCreature(defaultState, creature)).toEqual(expectedState);
    const expectedCreature = {
      name: 'name',
      initiative: 9,
      healthPoints: 10,
    };
    expect(createCreature).toHaveBeenCalledWith(3, expectedCreature);
  });

  it('removes focus on a creature if it is set', () => {
    const creature = creatureInput({
      name: 'name',
      initiative: () => 9,
      healthPoints: () => 10,
    });

    const createdCreature = partialCreature({
      name: 'name',
      initiative: 9,
      healthPoints: 10,
      maxHealthPoints: 10,
      id: 3,
      alive: true,
      conditions: [],
      notes: [],
    });

    vi.mocked(createCreature).mockReturnValue(createdCreature);

    const state: Battle = {
      ...defaultState,
      focusedCreature: 0,
    };

    const expectedState = {
      ...state,
      creatures: [state.creatures[0], state.creatures[1], state.creatures[2], createdCreature],
      creatureIdCount: 4,
      focusedCreature: undefined,
      ariaAnnouncements: ['name added'],
    };

    expect(addCreature(state, creature)).toEqual(expectedState);
    const expectedCreature = {
      name: 'name',
      initiative: 9,
      healthPoints: 10,
    };
    expect(createCreature).toHaveBeenCalledWith(3, expectedCreature);
  });

  it('sorts creatures by their initiative', () => {
    const creature = creatureInput({
      name: 'name',
      initiative: () => 5,
      healthPoints: () => 10,
    });

    const createdCreature = partialCreature({
      name: 'name',
      initiative: 5,
      healthPoints: 10,
      maxHealthPoints: 10,
      id: 3,
      alive: true,
      conditions: [],
      notes: [],
    });

    vi.mocked(createCreature).mockReturnValue(createdCreature);

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        defaultState.creatures[1],
        defaultState.creatures[2],
        createdCreature,
      ],
      creatureIdCount: 4,
      ariaAnnouncements: ['name added'],
    };

    expect(addCreature(defaultState, creature)).toEqual(expectedState);
    const expectedCreature = {
      name: 'name',
      initiative: 5,
      healthPoints: 10,
    };

    expect(createCreature).toHaveBeenCalledWith(3, expectedCreature);
  });

  it('keeps the currently active creature', () => {
    const creature = creatureInput({
      name: 'name',
      initiative: () => 15,
      healthPoints: () => 10,
    });

    const createdCreature = partialCreature({
      name: 'name',
      initiative: 15,
      healthPoints: 10,
      maxHealthPoints: 10,
      id: 4,
      alive: true,
      conditions: [],
      notes: [],
    });

    vi.mocked(createCreature).mockReturnValue(createdCreature);

    const state: Battle = {
      ...defaultState,
      round: 1,
      activeCreature: 1,
    };

    const expectedState = {
      ...state,
      creatures: [createdCreature, state.creatures[0], state.creatures[1], state.creatures[2]],
      creatureIdCount: 4,
      activeCreature: 2,
      ariaAnnouncements: ['name added'],
    };

    expect(addCreature(state, creature)).toEqual(expectedState);
    const expectedCreature = {
      name: 'name',
      initiative: 15,
      healthPoints: 10,
    };
    expect(createCreature).toHaveBeenCalledWith(3, expectedCreature);
  });

  it('does not change the active creature if the battle has not begun', () => {
    const creature = creatureInput({
      name: 'name',
      initiative: () => 15,
      healthPoints: () => 10,
    });

    const createdCreature = partialCreature({
      name: 'name',
      initiative: 15,
      healthPoints: 10,
      maxHealthPoints: 10,
      id: 3,
      alive: true,
      conditions: [],
      notes: [],
    });

    vi.mocked(createCreature).mockReturnValue(createdCreature);

    const state: Battle = {
      ...defaultState,
      round: 0,
      activeCreature: 0,
    };

    const expectedState = {
      ...state,
      creatures: [
        createdCreature,
        defaultState.creatures[0],
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
      creatureIdCount: 4,
      ariaAnnouncements: ['name added'],
    };

    expect(addCreature(state, creature)).toEqual(expectedState);
    const expectedCreature = {
      name: 'name',
      initiative: 15,
      healthPoints: 10,
    };
    expect(createCreature).toHaveBeenCalledWith(3, expectedCreature);
  });

  it('creates multiple creatures at once based on the quantity', () => {
    const initiative = vi.fn().mockReturnValueOnce(9).mockReturnValueOnce(10);

    const healthPoints = vi.fn().mockReturnValueOnce(4).mockReturnValueOnce(5);

    const creature = creatureInput({
      name: 'name',
      initiative,
      healthPoints,
      quantity: 2,
    });

    const createdCreature = partialCreature({
      name: 'name #1',
      initiative: 9,
      healthPoints: 4,
      maxHealthPoints: 4,
      id: 3,
      alive: true,
      conditions: [],
      notes: [],
    });

    const createdCreature2 = partialCreature({
      ...createdCreature,
      initiative: 10,
      healthPoints: 5,
      maxHealthPoints: 5,
      name: 'name #2',
      id: 4,
    });

    vi.mocked(createCreature)
      .mockReturnValueOnce(createdCreature)
      .mockReturnValueOnce(createdCreature2);

    const expectedState: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        defaultState.creatures[1],
        defaultState.creatures[2],
        createdCreature2,
        createdCreature,
      ],
      creatureIdCount: 5,
      ariaAnnouncements: ['creatures added'],
    };

    const newState = addCreature(defaultState, creature);

    expect(newState).toEqual(expectedState);
    expect(vi.mocked(createCreature).mock.calls.length).toBe(2);
    const expectedCreature1 = {
      name: 'name',
      number: 1,
      initiative: 9,
      healthPoints: 4,
    };
    const expectedCreature2 = {
      name: 'name',
      number: 2,
      initiative: 10,
      healthPoints: 5,
    };
    expect(createCreature).toHaveBeenCalledWith(3, expectedCreature1);
    expect(createCreature).toHaveBeenCalledWith(4, expectedCreature2);
  });

  it('adds multiple creatures to an existing group based on the quantity', () => {
    const creature = creatureInput({
      name: 'Goblin',
      initiative: () => 9,
      healthPoints: () => 10,
      quantity: 2,
    });

    const createdCreature = partialCreature({
      name: 'goblin #5',
      initiative: 9,
      healthPoints: 10,
      maxHealthPoints: 10,
      id: 5,
      alive: true,
      conditions: [],
      notes: [],
    });
    const createdCreature2 = partialCreature({ ...createdCreature, name: 'goblin #6', id: 6 });

    vi.mocked(createCreature)
      .mockReturnValueOnce(createdCreature)
      .mockReturnValueOnce(createdCreature2);

    const initialCreature = partialCreature({
      name: 'goblin #3',
      initiative: 15,
      healthPoints: 10,
      maxHealthPoints: 10,
      id: 3,
      alive: true,
      conditions: [],
      notes: [],
    });
    const initialCreature2 = partialCreature({ ...initialCreature, name: 'goblin#4', id: 4 });

    const initialState: Battle = {
      ...defaultState,
      creatures: [initialCreature, initialCreature2, ...defaultState.creatures],
      creatureIdCount: 5,
    };

    const expectedState = {
      ...initialState,
      creatures: [...initialState.creatures, createdCreature, createdCreature2],
      creatureIdCount: 7,
      ariaAnnouncements: ['creatures added'],
    };

    const newState = addCreature(initialState, creature);

    expect(newState).toEqual(expectedState);
    expect(vi.mocked(createCreature).mock.calls.length).toBe(2);
    const expectedCreature1 = {
      name: 'Goblin',
      number: 5,
      initiative: 9,
      healthPoints: 10,
    };
    const expectedCreature2 = {
      name: 'Goblin',
      number: 6,
      initiative: 9,
      healthPoints: 10,
    };
    expect(createCreature).toHaveBeenCalledWith(5, expectedCreature1);
    expect(createCreature).toHaveBeenCalledWith(6, expectedCreature2);
  });

  it('resets all errors', () => {
    const creature = creatureInput({
      name: 'name',
      initiative: () => 9,
      healthPoints: () => 10,
      quantity: 2,
    });

    const state: Battle = {
      ...defaultState,
      errors: ['create creature error'],
    };

    const result = addCreature(state, creature);
    expect(result.errors).toEqual(defaultState.errors);
  });
});

describe('getCreatureList', () => {
  it('returns the creature list and creature count', () => {
    const expected = [defaultState.creatures, 3];
    expect(getCreatureList(defaultState)).toEqual(expected);
  });
});

describe('unselectAll', () => {
  it('adds an aria announcement', () => {
    const result = unselectAll(defaultState);
    expect(result.ariaAnnouncements).toEqual(['All creatures unselected']);
  });
});
