import type { Secret } from '../sharing/secret';

// The shapes of a Battle and its Creatures, as the state managers keep them,
// autosave them and save them to files.

export type DiceTerm =
  { type: 'dice'; term: string; rolls: string[] } | { type: 'operator' | 'integer'; term: string };

/** A roll of dice notation: no result for no notation, an Error for bad notation. */
export type DiceRoll = { result: number | null | Error; terms?: DiceTerm[] };

export type Condition = {
  text: string;
  appliedAtRound: number;
  appliedAtSeconds: number;
  url: string;
  id: string;
};

export type Note = {
  text: string;
  appliedAtRound: number;
  appliedAtSeconds: number;
  id: number;
};

export type SpellLevel = '1st' | '2nd' | '3rd' | '4th' | '5th' | '6th' | '7th' | '8th' | '9th';

/** Spell slots by level. */
export type SpellSlots = Partial<Record<SpellLevel, number>>;

export type Spell = { label: string; total?: number; used?: number };

/** Spells by key: the spell's name, lowercase, without spaces. */
export type Spells = Record<string, Spell>;

export type Creature = {
  name: string;
  /** The name Players see in place of the name, if any. */
  alias?: string | null;
  initiative?: number | null;
  initiativeRoll?: DiceRoll | null;
  initiativeTieBreaker?: number | null;
  /** Added to a d20 when Roll the rest rolls this Creature's initiative. */
  initiativeModifier?: number | null;
  healthPoints?: number | null;
  maxHealthPoints?: number | null;
  armorClass?: number | null;
  temporaryHealthPoints?: number | null;
  id: number;
  alive: boolean;
  conditions: Condition[];
  notes: Note[];
  locked: boolean;
  shownToPlayers: boolean;
  hitPointsShownToPlayers: boolean;
  statBlock?: string | null;
  totalSpellSlots?: SpellSlots | null;
  usedSpellSlots?: SpellSlots | null;
  spells?: Spells;
  selected?: boolean;
  /** The Player ID of the Player who Controls it, if any (ADR 0004). */
  controllerId?: string | null;
};

/**
 * A Player who Controls at least one Creature, as the Battle saves them. Their
 * Player key is never saved: it comes back in their next hello (ADR 0004).
 */

export type SavedController = {
  displayName: string;
  /** The highest counter heard from them: anything at or below it is a replay. */
  highWaterMark: number;
};

/** Who released Control of a Creature, and how far their counter had come. */
export type ReleasedControl = { playerId: string } & SavedController;

/** A Condition as the creature list shows it: a Player's has no link or id. */
export type DisplayedCondition = Omit<Condition, 'url' | 'id'> & { url?: string; id?: string };

type DisplayedFields =
  'id' | 'name' | 'alive' | 'shownToPlayers' | 'hitPointsShownToPlayers' | 'notes';

/**
 * A Creature as the creature list shows it: the Dungeon Master's Creature, or
 * the SharedCreature a Player is sent, which has only some of its fields.
 */
export type DisplayedCreature = Pick<Creature, DisplayedFields> & {
  conditions: DisplayedCondition[];
} & Partial<Omit<Creature, DisplayedFields | 'conditions'>>;

export type InitiativeError = { type: 'InitiativeError'; context: number; message: string };

export type BattleError = string | InitiativeError;

/** A Battle's sharing: not shared, being shared, or Suspended. */
export type SharingState = 'notShared' | 'sharing' | 'suspended';

export type Battle = {
  creatures: Creature[];
  creatureIdCount: number;
  /** The index in creatures of the Creature whose turn it is. */
  activeCreature?: number | null;
  focusedCreature?: number | null;
  round: number;
  /** The id of the Creature whose turn it is, and the ids that have had a turn this round. */
  turn?: number | null;
  turns?: number[];
  ariaAnnouncements: string[];
  errors: BattleError[];
  battleId?: string;
  battleSecret?: Secret;
  sharing: SharingState;
  /** Saved Controllers by Player ID: only Players who Control a Creature. */
  controllers?: Record<string, SavedController>;
  /**
   * Creatures whose Controller released Control this turn, by Creature id:
   * who they were, to give it back. Each goes at the next turn or when the
   * Dungeon Master dismisses it.
   */
  releases?: Record<number, ReleasedControl>;
  /** The build that last wrote this Battle. Information only: loading never checks it. */
  battleTrackerVersion: string;
  /**
   * The shape of a saved Battle. A save loads only into a battle tracker with
   * the same number. Saves from before this field use their
   * battleTrackerVersion's major version instead.
   */
  saveFormatVersion: number;
  loaded?: boolean;
  autoSaveError?: boolean;
};
