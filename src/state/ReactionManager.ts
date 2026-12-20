// A Creature's Reaction (#223): only whether it is used, not which it was.
// It comes back as its own turn starts, not as the round changes, and Previous
// turn takes back a restore made by the Next turn it steps back over.

import { updateCreature } from './SpellsAndAbilitiesManager';
import type { Battle, Creature } from '../domain/types';

const findCreature = (state: Battle, creatureId: number) =>
  state.creatures.find(({ id }) => id === creatureId);

/** Its Reaction marked used, or restored by hand: either way no turn restored it. */
export function setReactionUsed(state: Battle, creatureId: number, used: boolean): Battle {
  const creature = findCreature(state, creatureId);
  if (!creature || typeof used !== 'boolean' || used === !!creature.reactionUsed) return state;
  return updateCreature(
    state,
    creatureId,
    { reactionUsed: used, reactionRestoredInRound: null },
    `${creature.name}'s Reaction is ${used ? 'used' : 'available'}`,
  );
}

/** The Creature whose turn Next turn starts: a used Reaction comes back, and says in which round. */
export function restoreReaction(creature: Creature, round: number): Creature {
  if (!creature.reactionUsed) return creature;
  return { ...creature, reactionUsed: false, reactionRestoredInRound: round };
}

/**
 * The Creature whose turn Previous turn leaves, in the round it leaves: the
 * turn never started, so a Reaction it restored is used again.
 */
export function unrestoreReaction(creature: Creature, round: number): Creature {
  if (creature.reactionRestoredInRound !== round) return creature;
  return { ...creature, reactionUsed: true, reactionRestoredInRound: null };
}
