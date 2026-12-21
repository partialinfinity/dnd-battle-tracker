// The messages the relay and its clients exchange: the one definition both
// ends compile against. Every update is a whole Shared Battle, never a diff,
// and the relay forwards it without keeping it.

import type { BattleId } from './battleId';
import type {
  LegendaryAction,
  SpellDraft,
  SpellOrAbility,
  SpellSlots,
  AbilityDraft,
  SpellChange,
} from '../domain/types';
import type { ConditionName } from '../domain/conditions';

/** A Player ID: the Player key's SHA-256, in base64url. */
export type PlayerId = string;

type Condition = {
  text: string;
  appliedAtRound: number;
  appliedAtSeconds: number;
  /** Each device looks its link up from this (see src/domain/conditions.ts). */
  id?: string;
};
type Note = { text: string; appliedAtRound: number; appliedAtSeconds: number; id: number };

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
 * A Creature as its Controller sees it: whole, hidden or not, with its hit
 * points either way. Its name is the Alias when it has one, never the name
 * behind it.
 */
export type ControlledCreature = {
  id: number;
  /** The Alias, when it has one. */
  name: string;
  /** It has an Alias, so its Controller can't rename it. */
  aliased?: true;
  initiative?: number | null;
  initiativeTieBreaker?: number | null;
  healthPoints?: number | null;
  maxHealthPoints?: number | null;
  temporaryHealthPoints?: number | null;
  armorClass?: number | null;
  alive: boolean;
  conditions: Condition[];
  notes: Note[];
  totalSpellSlots?: SpellSlots | null;
  usedSpellSlots?: SpellSlots | null;
  /** Its spells and Limited Uses: never a Legendary Action. */
  spellsAndAbilities?: ControlledSpellOrAbility[];
  /** The SRD monster it was created from: never sent with an Alias, which it would give away. */
  srdMonster?: string | null;
  /** Its spent Recharges asking for a roll this turn, by Limited Use id. */
  rechargePrompts?: number[];
  /** Its Reaction is used: only its Controller is sent it (#223). */
  reactionUsed?: boolean;
  shownToPlayers: boolean;
  hitPointsShownToPlayers: boolean;
};

/** A spell or ability as a Controller sees it. With an Alias, it has no SRD monster. */
export type ControlledSpellOrAbility = Exclude<SpellOrAbility, LegendaryAction>;

/** What one Controller sees beyond the Shared Battle (ADR 0004). */
export type ControllerView = {
  creatures: ControlledCreature[];
  /** The real turn, while one of their Creatures Hidden from Players has it. */
  turn?: { round: number; activeCreatureId: number };
};

/**
 * What a Controller may ask of the Dungeon Master: a named edit to one
 * Creature they Control, never replacement state (ADR 0004). The closed list;
 * the Dungeon Master applies nothing else.
 */
export type ControllerIntent =
  | { op: 'damage'; creatureId: number; amount: number }
  | { op: 'heal'; creatureId: number; amount: number }
  | { op: 'setInitiative'; creatureId: number; initiative: number }
  | { op: 'setMaxHp'; creatureId: number; maxHp: number }
  | { op: 'setTempHp'; creatureId: number; tempHp: number }
  | { op: 'setAc'; creatureId: number; ac: number }
  | { op: 'setName'; creatureId: number; name: string }
  | { op: 'kill'; creatureId: number }
  | { op: 'stabilize'; creatureId: number }
  | { op: 'addCondition'; creatureId: number; condition: ConditionName }
  | { op: 'removeCondition'; creatureId: number; condition: ConditionName }
  | { op: 'setTotalSpellSlots'; creatureId: number; level: string; slots: number }
  | { op: 'setUsedSpellSlots'; creatureId: number; level: string; slots: number }
  /** A spell, used the way the row it is added from says. */
  | { op: 'addSpell'; creatureId: number; spell: SpellDraft }
  /** An ability that isn't a spell, in the Limited row. */
  | { op: 'addAbility'; creatureId: number; ability: AbilityDraft }
  /** How a spell or ability is used, by its own id. */
  | { op: 'changeSpell'; creatureId: number; spellId: number; change: SpellChange }
  | { op: 'removeSpell'; creatureId: number; spellId: number }
  /** Puts back a spell removed this turn. */
  | { op: 'undoRemoval'; creatureId: number; spellId: number }
  /** How many of a Limited Use's uses are spent, sent as a total: the last write wins. */
  | { op: 'setLimitedUseUsed'; creatureId: number; limitedUseId: number; used: number }
  /** A Recharge prompt answered: a d6 roll from their device, or null for Not now. */
  | { op: 'answerRecharge'; creatureId: number; limitedUseId: number; roll: number | null }
  | { op: 'addNote'; creatureId: number; text: string }
  | { op: 'updateNote'; creatureId: number; noteId: number; text: string }
  | { op: 'removeNote'; creatureId: number; noteId: number }
  /** Its Reaction marked used, or restored by hand. */
  | { op: 'setReactionUsed'; creatureId: number; used: boolean }
  | { op: 'releaseControl'; creatureId: number };

/** Every op on the closed list. */
export const CONTROLLER_OPS: readonly ControllerIntent['op'][] = [
  'damage',
  'heal',
  'setInitiative',
  'setMaxHp',
  'setTempHp',
  'setAc',
  'setName',
  'kill',
  'stabilize',
  'addCondition',
  'removeCondition',
  'setTotalSpellSlots',
  'setUsedSpellSlots',
  'addSpell',
  'addAbility',
  'changeSpell',
  'removeSpell',
  'undoRemoval',
  'setLimitedUseUsed',
  'answerRecharge',
  'addNote',
  'updateNote',
  'removeNote',
  'setReactionUsed',
  'releaseControl',
];
/**
 * Each Controller's part, by Player ID: their ControllerView sealed under a
 * key derived from their Player key (controllerViews.ts), in base64url. Null
 * while their Player key isn't known.
 */
export type ControllerParts = Record<PlayerId, string | null>;

/**
 * The shape of what the Dungeon Master sends: raise it whenever that changes,
 * a part or an intent included. A Player whose build has another number only
 * watches: their Controller's editing controls are hidden until both reload
 * to the same build. 1 is the first with spells and abilities by id (#164),
 * 2 the first that adds, changes and removes them from the card's rows, 3 the
 * first with abilities and Recharge prompts, 4 the first with the Reaction, 5
 * the first whose spells and abilities say whether they use one, and 6 the
 * first whose Conditions carry no link: each device builds its own.
 */
export const MESSAGE_VERSION = 6;

/**
 * Dungeon Master to Players, through the relay. Sent as a binary frame sealed
 * with the Battle Key (battleKey.ts): the relay forwards the bytes it can't read.
 */
export type DungeonMasterMessage =
  | {
      type: 'battle';
      /** MESSAGE_VERSION, as the Dungeon Master's build has it. Absent from builds before it. */
      version?: number;
      battle: SharedBattle;
      controllers?: ControllerParts;
    }
  | { type: 'suspended' }
  | { type: 'stopped' };

/** Relay to Dungeon Master, as JSON text. It holds nothing about the Battle. */
export type RelayToDungeonMasterMessage =
  /** A Player joined: send the whole Shared Battle. */
  | { type: 'snapshot-request' }
  /** A newer Dungeon Master tab took over; this socket is about to close. */
  | { type: 'moved' };

/**
 * The relay's own message to a Player, as JSON text. Everything else a Player
 * receives is a sealed DungeonMasterMessage. A Player sends only binary
 * frames, sealed PlayerMessages, which the relay forwards to the Dungeon
 * Master alone; a Player socket that sends text is closed (ADR 0004).
 */
export type RelayToPlayerMessage = { type: 'dungeon-master-away' };

/** Where the relay listens: /parties/battles/:Battle ID, the path PartySocket connects to. */
export const RELAY_PREFIX = 'parties';
export const RELAY_PARTY = 'battles';

/** The WebSocket subprotocol every client offers, and the relay answers with. */
export const RELAY_PROTOCOL = 'dnd-battle-tracker';
/** The Dungeon Master offers a second subprotocol carrying its proof, never its secret. */
export const PROOF_PROTOCOL_PREFIX = 'proof.';

/** The relay's guards, which the clients keep under. Sizes are of the ciphertext. */
export const LIMITS = {
  maxMessageBytes: 256 * 1024,
  /** A Player's frame, which holds a hello or one intent. */
  maxPlayerMessageBytes: 16 * 1024,
  /** For each connection, the Dungeon Master's and each Player's. */
  maxMessagesPerSecond: 5,
  /** Player connections to one Battle ID. The Dungeon Master is never counted. */
  maxPlayerConnections: 50,
  /** Player connections to one Battle ID from one address: a table on one network fits. */
  maxPlayerConnectionsPerAddress: 10,
} as const;
