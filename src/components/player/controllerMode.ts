import { createCreatureManagement } from '../app/creatureManagement';
import type { CreatureManagement } from '../app/creatureManagement';
import type { ControllerIntent } from '../../sharing/protocol';

/** How a Controller's own cards act: the Dungeon Master's card, sending intents. */
export type ControllerMode = {
  management: CreatureManagement;
  /** The Dungeon Master is away or Suspended: the tools grey out, and nothing is sent. */
  paused: boolean;
  /** What is on its way to the Dungeon Master, by Creature: "HP". */
  pending: ReadonlyMap<number, string>;
};

// The Dungeon Master's card calls a state manager for each edit: here, any
// the closed list doesn't name does nothing, and the card offers no tool for it.
const doNothing = createCreatureManagement(() => () => {});

/** The edits a Controller's card makes, as intents (ADR 0004). */
export function controllerManagement(send: (intent: ControllerIntent) => void): CreatureManagement {
  return {
    ...doNothing,
    damageCreature: (creatureId, amount) => send({ op: 'damage', creatureId, amount }),
    healCreature: (creatureId, amount) => send({ op: 'heal', creatureId, amount }),
  };
}
