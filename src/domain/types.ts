import type { Secret } from '../sharing/secret';

// The shapes of a Battle and its Creatures, as the state managers keep them,
// autosave them and save them to files.

export type DiceTerm =
  { type: 'dice'; term: string; rolls: string[] } | { type: 'operator' | 'integer'; term: string };

/** A roll of dice notation: no result for no notation, an Error for bad notation. */
export type DiceRoll = { result: number | null | Error; terms?: DiceTerm[] };

/** A roll as a Creature keeps it: one that rolled, or none. An Error can't be saved. */
export type KeptDiceRoll = { result: number | null; terms?: DiceTerm[] };

export type Condition = {
  text: string;
  appliedAtRound: number;
  appliedAtSeconds: number;
  /** Its link is looked up from this, on each device: never saved or sent. */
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

/**
 * What every spell and ability has. Only names, levels, uses, SRD links and
 * typed text are kept: never SRD text (#164).
 */
type Entry = {
  /** Unique on its Creature, and never given twice: it counts up from entryIdCount. */
  id: number;
  name: string;
  /** What someone typed, shown first alongside any SRD text: at most 1,000 characters. */
  description?: string | null;
  /** The SRD monster whose stat block holds its text or notes, by its SRD id. */
  srdMonster?: string | null;
  /**
   * Uses a Reaction (#224): ticked, or from its monster's Reactions section.
   * A spell's own says; else the Limited Use it is in says. Never on a
   * Legendary Action, which isn't a Reaction.
   */
  reaction?: boolean;
};

/** A spell, wherever it is on a Creature. */
export type Spell = Entry & {
  /** The SRD spell, by its SRD id: unlinked, its name is matched when its details are opened. */
  srdSpell?: string | null;
  /** 0 for a cantrip. None for homebrew without one, or a spell converted from an old save. */
  level?: number | null;
};

/** How often a Limited Use comes back. Recharge comes back on a d6 roll of `from` or more. */
export type Limit = { type: 'perDay' } | { type: 'perRest' } | { type: 'recharge'; from: number };

export type AtWillSpell = Spell & { usedAs: 'atWill' };

/** Cast from the Creature's spell slots, of its own level or higher. */
export type SlotSpell = Spell & { usedAs: 'slots' };

/**
 * Uses that run out until restored. One spell gives it that spell's name,
 * several share its count under its own name, and none makes it an ability.
 * Pact Magic is per rest. A Recharge always has exactly one use.
 */
export type LimitedUse = Entry & {
  usedAs: 'limitedUse';
  limit: Limit;
  /** 1 to 9. */
  total: number;
  used: number;
  spells: Spell[];
};

/** Paid for from the Creature's Legendary Action pool. */
export type LegendaryAction = Entry & {
  usedAs: 'legendaryAction';
  /** 1 to 3, from the pool. */
  cost: number;
  /** Once taken, it can't be taken again until the start of the Creature's next turn. */
  oncePerTurn: boolean;
  /** A oncePerTurn action taken since the Creature's turn last started. */
  usedThisTurn?: boolean;
  /** When it is a spell, the spell's own fields. */
  spell?: Pick<Spell, 'srdSpell' | 'level'> | null;
};

/** One of a Creature's spells and abilities, by how it is used. */
export type SpellOrAbility = AtWillSpell | SlotSpell | LimitedUse | LegendaryAction;

/** How a spell is used, as the Add and Change forms set it. Level 0 is a cantrip. */
export type SpellUse =
  | { usedAs: 'atWill' | 'slots'; level?: number | null }
  | { usedAs: 'limitedUse'; level?: number | null; limit: Limit; total: number };

/** A spell to add: its name, its SRD link if any, what was typed about it, and how it is used. */
export type SpellDraft = SpellUse & {
  name: string;
  srdSpell?: string | null;
  description?: string | null;
  reaction?: boolean;
};

/**
 * An ability to add, that isn't a spell: its name, its limit and uses, what
 * was typed about it, and the SRD monster whose stat block holds its text.
 */
export type AbilityDraft = {
  name: string;
  limit: Limit;
  total: number;
  description?: string | null;
  srdMonster?: string | null;
  reaction?: boolean;
};

/**
 * A Legendary Action to add: a spell (its SRD link and level), the monster's
 * own action (its SRD monster), or homebrew. It costs 1 to 3.
 */
export type LegendaryActionDraft = {
  name: string;
  cost: number;
  oncePerTurn: boolean;
  description?: string | null;
  srdMonster?: string | null;
  srdSpell?: string | null;
  level?: number | null;
};

/** A Legendary Action changed: a description left out is kept, and a blank one removed. */
export type LegendaryActionChange = {
  cost: number;
  oncePerTurn: boolean;
  description?: string | null;
};

/**
 * A spell changed: how it is used, what is typed about it, blank for none, and
 * whether it uses a Reaction. Either left out is kept.
 */
export type SpellChange = SpellUse & { description?: string | null; reaction?: boolean };

/** A spent Recharge asking for a d6 roll this turn: its Creature, and its Limited Use. */
export type RechargePrompt = { creatureId: number; limitedUseId: number };

/**
 * A spell taken off a Creature this turn, whole as its entry was, so Undo can
 * put it back in its place. Only the Dungeon Master's device keeps it.
 */
export type Removal = {
  creatureId: number;
  /** The removed spell's own id. */
  spellId: number;
  /** Where its entry stood in the list. */
  index: number;
  entry: SpellOrAbility;
  /** The Legendary Action pool, when the last Legendary Action took it away. */
  legendaryActions?: Uses;
};

/** A counter beside the list: how many there are, and how many are spent. */
export type Uses = { total: number; used: number };

export type Creature = {
  name: string;
  /** The name Players see in place of the name, if any. */
  alias?: string | null;
  initiative?: number | null;
  initiativeRoll?: KeptDiceRoll | null;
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
  totalSpellSlots?: SpellSlots | null;
  usedSpellSlots?: SpellSlots | null;
  /** Its spells and abilities, in the order they were added. */
  spellsAndAbilities?: SpellOrAbility[];
  /** The next id a spell or ability is given. */
  entryIdCount?: number;
  /** The Legendary Action pool, 1 to 9: only while it has a Legendary Action. */
  legendaryActions?: Uses | null;
  /** Legendary Resistance, 1 to 9: only with a total of 1 or more. */
  legendaryResistance?: Uses | null;
  /** The SRD monster it was created from, by its SRD id. None in a Creature from an old save. */
  srdMonster?: string | null;
  selected?: boolean;
  /** The Player ID of the Player who Controls it, if any (ADR 0004). */
  controllerId?: string | null;
  /** Its Reaction is used: it comes back as its turn starts (#223). */
  reactionUsed?: boolean;
  /** The round whose Next turn gave its Reaction back, for Previous turn to take back. */
  reactionRestoredInRound?: number | null;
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

/** A Condition as the creature list shows it: its id gives its link, where it has one. */
export type DisplayedCondition = Omit<Condition, 'id'> & { id?: string };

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

/** An autosave that couldn't be used, set aside: the error offers it as a file (ADR 0009). */
export type SetAsideError = { type: 'SetAsideError'; message: string };

export type BattleError = string | InitiativeError | SetAsideError;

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
  /** Spells removed this turn, to be put back: they go when the turn moves. */
  removals?: Removal[];
  /** Recharges asking for a roll at the start of this turn: they go when the turn moves. */
  rechargePrompts?: RechargePrompt[];
  /**
   * Creatures whose Legendary Action cue is settled this turn, by id: they
   * took a Legendary Action or pressed Skip. They go when the turn moves.
   */
  legendaryCuesSettled?: number[];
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

/**
 * Fields kept only for the screen, or only for this page: never saved,
 * autosaved or read back. No Undo line outlives the page, so removals don't.
 */
export type UnsavedField = 'ariaAnnouncements' | 'errors' | 'loaded' | 'autoSaveError' | 'removals';

/** A Battle as it is saved to a file and autosaved, and checked as it is read (ADR 0009). */
export type SavedBattle = Omit<Battle, UnsavedField>;
