import { addAnnouncements } from './announcements';
import { MAX_CREATURES } from '../domain/limits';
import { updateErrors } from './ErrorManager';
import Creatures from '../domain/creatures';
import { createCreature } from './CreatureManager';
import { sortByInitiative } from './InitiativeManager';
import { pruneControllers } from './ControlManager';
import type { Battle, Creature } from '../domain/types';
import type { CreatureStats } from './CreatureManager';

/** A Creature to add: its rolls are made once for each Creature added. */
export type NewCreature = Omit<CreatureStats, 'initiative' | 'healthPoints'> & {
  quantity?: number;
  initiative: () => CreatureStats['initiative'];
  healthPoints: () => CreatureStats['healthPoints'];
};

function findCreatureIndex(creatures: Creature[], creature: Creature) {
  return creatures.findIndex(({ id }) => creature.id === id);
}

export function removeCreature(state: Battle, creatureId: number): Battle {
  if (state.creatures === undefined) {
    return state;
  }

  const creatures = state.creatures.filter(({ id }) => creatureId !== id);

  let activeCreature;

  if (creatures.length === 0) {
    activeCreature = null;
  } else if (state.activeCreature) {
    const currentlyActiveCreature = state.creatures[state.activeCreature];
    activeCreature =
      currentlyActiveCreature.id === creatureId
        ? state.activeCreature
        : findCreatureIndex(creatures, currentlyActiveCreature);
  } else {
    activeCreature = state.activeCreature;
  }

  const ariaAnnouncement = 'creature removed from battle';
  const ariaAnnouncements = addAnnouncements(state.ariaAnnouncements, [ariaAnnouncement]);
  // Removing a Creature removes its Control.
  return pruneControllers({
    ...state,
    creatures,
    activeCreature,
    // Its prompts go with it.
    rechargePrompts: state.rechargePrompts?.filter((prompt) => prompt.creatureId !== creatureId),
    legendaryCuesSettled: state.legendaryCuesSettled?.filter((id) => id !== creatureId),
    ariaAnnouncements,
  });
}

function createCreatures(
  creatureIdCount: number,
  creatures: Creature[],
  creatureStats: Omit<NewCreature, 'quantity'>,
  quantity: number,
) {
  if (quantity <= 1) {
    const initiative = creatureStats.initiative();
    const healthPoints = creatureStats.healthPoints();
    const creature = { ...creatureStats, initiative, healthPoints };
    return [createCreature(creatureIdCount, creature)];
  }

  const groupRegex = new RegExp(`^${creatureStats.name.toLowerCase()}\\s*#(\\d*)$`);
  const groupMatch = (_: Creature) => _.name.toLowerCase().match(groupRegex);

  const groupIndexes = creatures
    .filter((_) => groupMatch(_) !== null)
    .map((_) => parseInt(groupMatch(_)![1], 10))
    .sort((a, b) => a - b);

  const groupSize = groupIndexes.length;
  const groupOffset = groupSize > 0 ? groupIndexes[groupSize - 1] : 0;

  return Array.from({ length: quantity }, (_, i) => {
    const { name } = creatureStats;
    const number = i + 1 + groupOffset;
    const initiative = creatureStats.initiative();
    const healthPoints = creatureStats.healthPoints();
    return createCreature(creatureIdCount + i, {
      ...creatureStats,
      initiative,
      healthPoints,
      name,
      number,
    });
  });
}

export function addCreature(state: Battle, creature: NewCreature): Battle {
  const { quantity, ...creatureStats } = creature;
  const creatureQuantity = quantity || 1;
  if (state.creatures.length + creatureQuantity > MAX_CREATURES) {
    const room = MAX_CREATURES - state.creatures.length;
    return updateErrors(
      state,
      `A battle holds at most ${MAX_CREATURES} creatures, so ${room > 0 ? `only ${room} more can be added` : 'no more can be added'}.`,
    );
  }

  const newCreatures = createCreatures(
    state.creatureIdCount,
    state.creatures,
    creatureStats,
    creatureQuantity,
  );

  const [creatures, activeCreature] = sortByInitiative(
    [...state.creatures, ...newCreatures],
    state.activeCreature,
    state.round,
  );

  const creatureIdCount = state.creatureIdCount + creatureQuantity;

  const ariaAnnouncement =
    newCreatures.length > 1 ? 'creatures added' : `${newCreatures[0].name} added`;
  const ariaAnnouncements = addAnnouncements(state.ariaAnnouncements, [ariaAnnouncement]);

  return {
    ...state,
    creatures,
    creatureIdCount,
    activeCreature,
    focusedCreature: undefined,
    ariaAnnouncements,
    errors: [],
  };
}

export function getCreatureList(state: Battle): [Creature[], number] {
  const { creatures } = state;
  return [creatures, creatures.length];
}

export function unselectAll(state: Battle): Battle {
  const creatures = new Creatures(state.creatures)
    .updateAll((creature) => creature.unselect())
    .serialize();

  const ariaAnnouncements = addAnnouncements(state.ariaAnnouncements, ['All creatures unselected']);
  return {
    ...state,
    creatures,
    ariaAnnouncements,
  };
}
