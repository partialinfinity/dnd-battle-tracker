import { addAnnouncements } from './announcements';
import roll, { keptRoll } from '../domain/dice';
import { formatCreatureCount } from '../display/creatureCount';
import type { Battle, Creature } from '../domain/types';
import { addInitiativeToCreature } from './CreatureManager';
import { sortByInitiative } from './InitiativeManager';

// Typing, rolling and ordering initiative: in round 0 on the cards, and ties
// resolved with ↑/↓ in any round.

const hasInitiative = ({ initiative }: Creature) => Number.isInteger(initiative);

export function missingInitiative(creatures: Creature[]) {
  return creatures.filter((creature) => !hasInitiative(creature));
}

/** The notation rolled for a Creature's initiative, like "1d20+2". */
export function initiativeNotation(modifier: number) {
  if (modifier === 0) return '1d20';
  return `1d20${modifier > 0 ? '+' : ''}${modifier}`;
}

/** What the card's empty field shows: the modifier, like "+2". */
export function initiativePlaceholder(modifier: number | null | undefined) {
  if (modifier === null || modifier === undefined) return 'd20';
  return modifier < 0 ? String(modifier) : `+${modifier}`;
}

// Sorts by initiative, keeping the Active Creature; Creatures still missing
// initiative go last.
function sorted(state: Battle): Battle {
  const [creatures, activeCreature] = sortByInitiative(
    [...state.creatures],
    state.activeCreature,
    state.round,
  );
  if (state.round > 0) return { ...state, creatures, activeCreature };
  const set = creatures.filter(hasInitiative);
  return { ...state, creatures: set.concat(missingInitiative(creatures)) };
}

export function enterInitiative(state: Battle, creatureId: number, initiative: number): Battle {
  const updated = addInitiativeToCreature(state, creatureId, initiative);
  if (updated === state || state.round > 0) return updated;
  return sorted(updated);
}

export function rollRemainingInitiative(state: Battle): Battle {
  const rollable = ({ initiativeModifier }: Creature) =>
    initiativeModifier !== null && initiativeModifier !== undefined;
  const toRoll = missingInitiative(state.creatures).filter(rollable);
  if (toRoll.length === 0) return state;

  const ids = new Set(toRoll.map(({ id }) => id));
  const creatures = state.creatures.map((creature) => {
    if (!ids.has(creature.id)) return creature;
    const rolled = roll(initiativeNotation(creature.initiativeModifier as number));
    return { ...creature, initiative: rolled.result as number, initiativeRoll: keptRoll(rolled) };
  });
  const count = toRoll.length;
  const announcement = `Rolled initiative for ${formatCreatureCount(count)}`;
  return sorted({
    ...state,
    creatures,
    ariaAnnouncements: addAnnouncements(state.ariaAnnouncements, announcement),
  });
}

function tieGroup(creatures: Creature[], creatureId: number) {
  const creature = creatures.find(({ id }) => id === creatureId);
  if (!creature || !hasInitiative(creature)) return [];
  return creatures.filter(({ initiative }) => initiative === creature.initiative);
}

/** Where a Creature sits in its tie, or null when it isn't tied. */
export function tiePosition(creatures: Creature[], creatureId: number) {
  const group = tieGroup(creatures, creatureId);
  if (group.length < 2) return null;
  const index = group.findIndex(({ id }) => id === creatureId);
  return { first: index === 0, last: index === group.length - 1 };
}

export function moveInTie(state: Battle, creatureId: number, direction: 'up' | 'down'): Battle {
  const group = tieGroup(state.creatures, creatureId);
  const index = group.findIndex(({ id }) => id === creatureId);
  const other = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || other < 0 || other >= group.length) return state;

  const order = [...group];
  [order[index], order[other]] = [order[other], order[index]];
  // Tie breakers run high to low down the group.
  const breakers = new Map(order.map(({ id }, i) => [id, order.length - i]));
  const creatures = state.creatures.map((creature) =>
    breakers.has(creature.id)
      ? { ...creature, initiativeTieBreaker: breakers.get(creature.id) }
      : creature,
  );
  const { name } = group[index];
  return sorted({
    ...state,
    creatures,
    ariaAnnouncements: addAnnouncements(
      state.ariaAnnouncements,
      `${name} moved ${direction} the tie`,
    ),
  });
}
