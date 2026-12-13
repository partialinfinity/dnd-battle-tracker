import { partialCreature } from '../../test/fixtures/partialCreature';
import type { Battle } from '../domain/types';
import {
  nextInitiative,
  previousInitiative,
  getInitiative,
  sortByInitiative,
} from './InitiativeManager';
import defaultState from '../../test/fixtures/battle';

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

describe('nextInitiative', () => {
  it('starts the first round with the first creature in the list', () => {
    const expected: Battle = {
      ...defaultState,
      round: 1,
      activeCreature: 0,
      focusedCreature: 0,
      ariaAnnouncements: ["its Wellby's go"],
      turn: 0,
      turns: [0],
    };
    expect(nextInitiative(defaultState)).toEqual(expected);
  });

  it('does not advance the shared active creature or shared round on the first round if the first creature is hidden from Players', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        {
          ...defaultState.creatures[0],
          shownToPlayers: false,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
    };
    const expected = {
      ...state,
      round: 1,
      activeCreature: 0,
      focusedCreature: 0,
      ariaAnnouncements: ["its Wellby's go"],
      turn: 0,
      turns: [0],
    };
    expect(nextInitiative(state)).toEqual(expected);
  });

  it('sorts creatures by their initiative', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [...defaultState.creatures, droop],
    };
    const expected: Battle = {
      ...defaultState,
      creatures: [droop, ...defaultState.creatures],
      round: 1,
      activeCreature: 0,
      focusedCreature: 0,
      ariaAnnouncements: ["its Droop's go"],
      turn: 3,
      turns: [3],
    };
    expect(nextInitiative(state)).toEqual(expected);
  });

  it('announces if the active creature is dead', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        {
          ...defaultState.creatures[0],
          alive: false,
        },
        defaultState.creatures[1],
        defaultState.creatures[2],
      ],
    };
    const expected = {
      ...state,
      round: 1,
      activeCreature: 0,
      focusedCreature: 0,
      ariaAnnouncements: ["its Wellby's go. Wellby is dead/unconscious"],
      turn: 0,
      turns: [0],
    };
    expect(nextInitiative(state)).toEqual(expected);
  });

  it('advances the active creature by 1', () => {
    const state: Battle = {
      ...defaultState,
      round: 1,
      activeCreature: 0,
      focusedCreature: 0,
      turn: 0,
      turns: [0],
    };

    const expected: Battle = {
      ...defaultState,
      round: 1,
      activeCreature: 1,
      focusedCreature: 1,
      ariaAnnouncements: ["its Goblin #1's go"],
      turn: 1,
      turns: [0, 1],
    };

    expect(nextInitiative(state)).toEqual(expected);
  });

  it('advances the active creature by 1 after sorting creatures', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [...defaultState.creatures, droop],
      round: 1,
      activeCreature: 0,
      focusedCreature: 0,
      turn: 0,
      turns: [0],
    };

    const expected: Battle = {
      ...defaultState,
      creatures: [droop, ...defaultState.creatures],
      round: 1,
      activeCreature: 2,
      focusedCreature: 2,
      ariaAnnouncements: ["its Goblin #1's go"],
      turn: 1,
      turns: [0, 1],
    };

    expect(nextInitiative(state)).toEqual(expected);
  });

  it('resets the focused creature if it has been changed', () => {
    const state: Battle = {
      ...defaultState,
      round: 1,
      activeCreature: 0,
      focusedCreature: 2,
      turn: 0,
      turns: [0],
    };

    const expected: Battle = {
      ...defaultState,
      round: 1,
      activeCreature: 1,
      focusedCreature: 1,
      ariaAnnouncements: ["its Goblin #1's go"],
      turn: 1,
      turns: [0, 1],
    };

    expect(nextInitiative(state)).toEqual(expected);
  });

  it('starts at the top of the next round after all creatures have had their turn', () => {
    const state: Battle = {
      ...defaultState,
      round: 1,
      activeCreature: 2,
      focusedCreature: 2,
      turn: 2,
      turns: [0, 1, 2],
    };

    const expected: Battle = {
      ...defaultState,
      round: 2,
      activeCreature: 0,
      focusedCreature: 0,
      ariaAnnouncements: ["its Wellby's go"],
      turn: 0,
      turns: [0],
    };

    expect(nextInitiative(state)).toEqual(expected);
  });

  test('it does nothing if there are no creatures', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [],
      ariaAnnouncements: [],
      focusedCreature: null,
      turn: null,
      turns: [],
    };

    expect(nextInitiative(state)).toEqual(state);
  });

  // The Battle Toolbar focuses the first Creature missing initiative instead.
  test.each([undefined, null])(
    'does not continue, and shows no error, if a creature has an initiative of %s',
    (initiative) => {
      const state: Battle = {
        ...defaultState,
        creatures: [
          ...defaultState.creatures,
          partialCreature({
            name: 'Droop',
            healthPoints: 10,
            maxHealthPoints: 10,
            initiative,
            id: 3,
            alive: true,
            conditions: [],
            notes: [],
          }),
        ],
      };
      expect(nextInitiative(state)).toBe(state);
    },
  );

  test('clears existing errors when advancing to next initiative', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        ...defaultState.creatures,
        partialCreature({
          name: 'Droop',
          initiative: 1,
          healthPoints: 10,
          maxHealthPoints: 10,
          id: 3,
          alive: true,
          conditions: [],
          notes: [],
        }),
      ],
      errors: ['some error'],
    };
    const expected = {
      ...state,
      round: 1,
      activeCreature: 0,
      focusedCreature: 0,
      errors: [],
      ariaAnnouncements: ["its Wellby's go"],
      turn: 0,
      turns: [0],
    };
    expect(nextInitiative(state)).toEqual(expected);
  });
});

describe('getInitiative', () => {
  it('gets the round and the name and id of the currently active creature for a DM session', () => {
    const state: Battle = {
      ...defaultState,
      activeCreature: 2,
      round: 1,
    };
    expect(getInitiative(state)).toEqual([1, 'Goblin #2', 2]);
  });

  it('gets the round and the name and id of the currently active creature if it is hidden from Players', () => {
    const state: Battle = {
      ...defaultState,
      activeCreature: 1,
      round: 1,
    };
    expect(getInitiative(state)).toEqual([1, 'Goblin #1', 1]);
  });

  it('returns round 0 and no name and id if there are no creatures', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [],
    };
    expect(getInitiative(state)).toEqual([0, '', null]);
  });

  it('returns round 0 and no name and id if the battle has not started', () => {
    const state: Battle = {
      ...defaultState,
      round: 0,
    };
    expect(getInitiative(state)).toEqual([0, '', null]);
  });
});

describe('sortByInitiative', () => {
  it('sorts out of order creatures by their initiative, maintaining the active creature', () => {
    const creatures = [
      {
        ...defaultState.creatures[0],
        initiative: 1,
      },
      {
        ...defaultState.creatures[1],
        initiative: 3,
      },
      {
        ...defaultState.creatures[2],
        initiative: 2,
      },
    ];

    const expectedCreatures = [creatures[1], creatures[2], creatures[0]];

    expect(sortByInitiative(creatures, 1, 1)).toEqual([expectedCreatures, 0]);
  });

  it('maintains the original order of creatures with the same initiative', () => {
    const creatures = [
      defaultState.creatures[0],
      {
        ...defaultState.creatures[1],
        initiativeTieBreaker: undefined,
      },
      {
        ...defaultState.creatures[2],
        initiativeTieBreaker: undefined,
      },
    ];

    expect(sortByInitiative(creatures, 1, 1)).toEqual([creatures, 1]);
  });

  it('maintains the original order of creatures with the same initiative and tie breaker', () => {
    const creatures = [
      defaultState.creatures[0],
      {
        ...defaultState.creatures[1],
        initiativeTieBreaker: 1,
      },
      {
        ...defaultState.creatures[2],
        initiativeTieBreaker: 1,
      },
    ];

    expect(sortByInitiative(creatures, 1, 1)).toEqual([creatures, 1]);
  });

  it('sorts creatures with the same initiative according to their tie breaker, maintaining the active creature', () => {
    const creatures = [
      defaultState.creatures[0],
      {
        ...defaultState.creatures[1],
        initiativeTieBreaker: 1,
      },
      {
        ...defaultState.creatures[2],
        initiativeTieBreaker: 2,
      },
    ];

    const expectedCreatures = [creatures[0], creatures[2], creatures[1]];

    expect(sortByInitiative(creatures, 1, 1)).toEqual([expectedCreatures, 2]);
  });

  it('treats a null tie breaker as 0', () => {
    const creatures = [
      defaultState.creatures[0],
      {
        ...defaultState.creatures[1],
        initiativeTieBreaker: null,
      },
      {
        ...defaultState.creatures[2],
        initiativeTieBreaker: 1,
      },
    ];

    const expectedCreatures = [creatures[0], creatures[2], creatures[1]];

    expect(sortByInitiative(creatures, 1, 1)).toEqual([expectedCreatures, 2]);
  });

  it('treats an undefined tie breaker as 0', () => {
    const creatures = [
      defaultState.creatures[0],
      {
        ...defaultState.creatures[1],
        initiativeTieBreaker: undefined,
      },
      {
        ...defaultState.creatures[2],
        initiativeTieBreaker: 1,
      },
    ];

    const expectedCreatures = [creatures[0], creatures[2], creatures[1]];

    expect(sortByInitiative(creatures, 1, 1)).toEqual([expectedCreatures, 2]);
  });

  it('does not change the active creature after sorting if combat as not started yet', () => {
    const creatures = [
      {
        ...defaultState.creatures[0],
        initiative: 1,
      },
      {
        ...defaultState.creatures[1],
        initiative: 3,
      },
      {
        ...defaultState.creatures[2],
        initiative: 2,
      },
    ];

    const expectedCreatures = [creatures[1], creatures[2], creatures[0]];

    const result = sortByInitiative(expectedCreatures, undefined, 0);
    expect(result).toEqual([expectedCreatures, undefined]);
  });
});

describe('previousInitiative', () => {
  const turnsTaken = (count: number) => {
    let state: Battle = defaultState;
    for (let i = 0; i < count; i += 1) state = nextInitiative(state);
    return { ...state, ariaAnnouncements: [] };
  };

  it('does nothing before the battle has started', () => {
    expect(previousInitiative(defaultState)).toBe(defaultState);
  });

  it('makes the previous Creature active and focused, and announces it', () => {
    const state = previousInitiative(turnsTaken(2));
    expect(state).toMatchObject({
      round: 1,
      activeCreature: 0,
      focusedCreature: 0,
      turn: 0,
      turns: [0],
      ariaAnnouncements: ["back to Wellby's go"],
    });
  });

  it('steps back into the round before', () => {
    const state = previousInitiative(turnsTaken(4));
    expect(state).toMatchObject({ round: 1, activeCreature: 2, turn: 2, turns: [0, 1, 2] });
  });

  it('returns the battle to not started from the first turn, keeping the Creatures', () => {
    const state = previousInitiative(turnsTaken(1));
    expect(state).toMatchObject({
      round: 0,
      activeCreature: null,
      focusedCreature: undefined,
      turn: null,
      turns: [],
      creatures: defaultState.creatures,
      ariaAnnouncements: ['battle not started'],
    });
  });

  it('changes nothing about the Creatures: conditions, notes and HP stay', () => {
    const hurt = turnsTaken(2);
    const changed: Battle = {
      ...hurt,
      creatures: hurt.creatures.map((creature) => ({
        ...creature,
        healthPoints: 1,
        notes: [{ text: 'Marked', appliedAtRound: 1, appliedAtSeconds: 6, id: 0 }],
      })),
    };
    expect(previousInitiative(changed).creatures).toEqual(changed.creatures);
  });

  it('moves forward again after stepping back', () => {
    const state = nextInitiative(previousInitiative(turnsTaken(3)));
    expect(state).toMatchObject({ round: 1, turn: 2, turns: [0, 1, 2] });
  });
});
