// The messages the relay and its clients exchange: the one definition both
// ends compile against. Every update is a whole Shared Battle, never a diff,
// and the relay forwards it without keeping it.

import type { BattleId } from './battleId';

type Condition = { text: string; appliedAtRound: number; appliedAtSeconds: number };
type Note = Condition & { id: number };

/** A Creature as a Player sees it. Hit points are present only when shown to Players. */
export type SharedCreature = {
  id: number;
  name: string;
  initiative?: number | null;
  initiativeTieBreaker?: number | null;
  alive: boolean;
  conditions: Condition[];
  notes: Note[];
  shownToPlayers: true;
  hitPointsShownToPlayers: boolean;
  healthPoints?: number | null;
  maxHealthPoints?: number | null;
  temporaryHealthPoints?: number | null;
};

/** The player-safe projection of a Battle. */
export type SharedBattle = {
  battleId: BattleId;
  round: number;
  creatures: SharedCreature[];
  /** The Creature Players see as having the turn, or null before the Battle starts. */
  activeCreatureId: number | null;
};

/**
 * Dungeon Master to Players, through the relay. Sent as a binary frame sealed
 * with the Battle Key (battleKey.ts): the relay forwards the bytes it can't read.
 */
export type DungeonMasterMessage =
  { type: 'battle'; battle: SharedBattle } | { type: 'suspended' } | { type: 'stopped' };

/** Relay to Dungeon Master, as JSON text. It holds nothing about the Battle. */
export type RelayToDungeonMasterMessage =
  /** A Player joined: send the whole Shared Battle. */
  | { type: 'snapshot-request' }
  /** A newer Dungeon Master tab took over; this socket is about to close. */
  | { type: 'moved' };

/**
 * The relay's own message to a Player, as JSON text. Everything else a Player
 * receives is a sealed DungeonMasterMessage. Players send nothing: a Player
 * socket that does is closed.
 */
export type RelayToPlayerMessage = { type: 'dungeon-master-away' };

/** Where the relay listens: PartyServer's /parties/:binding/:Battle ID. */
export const RELAY_PREFIX = 'parties';
export const RELAY_PARTY = 'battles';

/** The WebSocket subprotocol every client offers, and the relay answers with. */
export const RELAY_PROTOCOL = 'dnd-battle-tracker';
/** The Dungeon Master offers a second subprotocol carrying its proof, never its secret. */
export const PROOF_PROTOCOL_PREFIX = 'proof.';

/** The relay's guards, which the clients keep under. Sizes are of the ciphertext. */
export const LIMITS = {
  maxMessageBytes: 256 * 1024,
  maxMessagesPerSecond: 5,
  maxConnections: 50,
} as const;
