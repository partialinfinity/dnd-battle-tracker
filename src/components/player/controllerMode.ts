import { createCreatureManagement } from '../app/creatureManagement';
import type { ControllerIntent } from '../../sharing/protocol';

/** How a Controller's own cards act: the Dungeon Master's card, sending intents (ADR 0004). */
export type ControllerMode = {
  /** Sends an intent to the Dungeon Master: false when it couldn't go. */
  send: (intent: ControllerIntent) => boolean;
  /** The Dungeon Master is away or Suspended: the tools grey out, and nothing is sent. */
  away: boolean;
  /** What is on its way to the Dungeon Master, by Creature: "HP". */
  pending: ReadonlyMap<number, string>;
};

/** What the ribbon says is on its way, for each op. */
export const SENDING: Record<ControllerIntent['op'], string> = {
  damage: 'HP',
  heal: 'HP',
};

/**
 * The card's own edits, which on a Controller's card change nothing: only the
 * tools their intents cover are offered, and those send.
 */
export const noEdits = createCreatureManagement(() => () => {});
