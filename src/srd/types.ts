// The SRD in the tracker's own terms. Nothing here is specific to a provider:
// an id means something only to the module that gave it out.

export type MonsterSummary = { id: string; name: string };

/** A spell in the SRD's list: its level is 0 for a cantrip, null if not given. */
export type SpellSummary = { id: string; name: string; level: number | null };

/** A spell as a monster casts it: its SRD id, and the level the monster casts it at. */
export type MonsterSpell = { name: string; srdSpell: string | null; level: number | null };

/**
 * What a spell does, as the SRD writes it. The description and the upcast text
 * are Markdown: paragraphs on their own lines, and tables.
 */
export type SpellText = {
  id: string;
  name: string;
  level: number | null;
  school: string | null;
  castingTime: string | null;
  /** Its casting time is a Reaction (#224). */
  reaction: boolean;
  range: string | null;
  /** "V, S, M (its material)". */
  components: string | null;
  duration: string | null;
  concentration: boolean;
  ritual: boolean;
  description: string;
  /** What it does from a higher spell slot, when the description doesn't say. */
  higherLevel: string | null;
};

/**
 * A limit on casting: one spell, or several that share their uses ("A / B").
 * From its Reactions section, each is cast as a Reaction.
 */
export type SpellsPerDay = {
  name: string;
  times: number;
  spells: MonsterSpell[];
  reaction?: boolean;
};

export type MonsterStats = {
  id: string;
  name: string;
  hitPoints: number | null;
  hitPointsRoll: string | null;
  armorClass: number | null;
  initiativeModifier: number | null;
  spellsPerDay: SpellsPerDay[];
  /** The spells it casts at will. */
  atWill: MonsterSpell[];
  /** Notes on how it casts its spells ("Self only"), by SRD spell id. */
  spellNotes: Record<string, string>;
  /**
   * Its abilities that aren't spells and have a limit: Recharge, per rest and
   * per day. Never Legendary Resistance, which has its own place (#164).
   */
  abilities: MonsterAbility[];
  /** Its Legendary Actions, with their text: none for most monsters. */
  legendaryActions: MonsterLegendaryAction[];
  /** How many Legendary Resistances it has out of its lair, or null for none. */
  legendaryResistance: number | null;
};

/** A Legendary Action from a monster's stat block. The SRD gives no cost: each is 1. */
export type MonsterLegendaryAction = {
  name: string;
  description: string;
  /** Its text says it "can't take this action again until the start of its next turn". */
  oncePerTurn: boolean;
};

/** How often a monster's ability can be used: as the tracker's Limited Uses count it. */
export type MonsterLimit =
  { type: 'perDay' } | { type: 'perRest' } | { type: 'recharge'; from: number };

/** An ability from a monster's stat block, with its text: shown, never saved. */
export type MonsterAbility = {
  name: string;
  limit: MonsterLimit;
  total: number;
  description: string;
  /** From its Reactions section: using it takes a Reaction. */
  reaction?: boolean;
};
