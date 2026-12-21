// Finding one Creature in the battle, and changing it with an announcement:
// shared by the managers of its spells, Legendary Actions, Recharge and Reaction.

import { addAnnouncements } from './announcements';
import type { Battle, Creature } from '../domain/types';

export const findCreature = (state: Battle, creatureId: number) =>
  state.creatures.find(({ id }) => id === creatureId);

/** A Creature changed, and the change announced. */
export function updateCreature(
  state: Battle,
  creatureId: number,
  update: Partial<Creature>,
  announcement: string,
): Battle {
  return {
    ...state,
    creatures: state.creatures.map((creature) =>
      creature.id === creatureId ? { ...creature, ...update } : creature,
    ),
    ariaAnnouncements: addAnnouncements(state.ariaAnnouncements, announcement),
  };
}
