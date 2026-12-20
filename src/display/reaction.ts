// What a Creature's Reaction chip shows (#223): available, used, or that it
// can't react, and why. Can't react isn't a mark: it takes nothing away, and
// the Reaction is as it was once the Creature can act again.

import type { DisplayedCreature } from '../domain/types';

/** The conditions under which a Creature can't take a Reaction. */
const CANT_REACT = ['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'];

export type Reaction =
  { state: 'available' } | { state: 'used' } | { state: 'cantReact'; why: string };

export function reactionOf({ alive, conditions, reactionUsed }: DisplayedCreature): Reaction {
  const condition = CANT_REACT.find((name) => conditions.some(({ text }) => text === name));
  if (condition) return { state: 'cantReact', why: condition };
  if (!alive) return { state: 'cantReact', why: 'Dead' };
  return reactionUsed ? { state: 'used' } : { state: 'available' };
}

/**
 * What the chip is called, as a screen reader and its tooltip say it. Each
 * starts with the "Reaction" it shows, so a voice command can name it.
 */
export function reactionText(reaction: Reaction) {
  if (reaction.state === 'cantReact') return `Reaction: can't react (${reaction.why})`;
  return reaction.state === 'used' ? 'Reaction used' : 'Reaction available';
}
