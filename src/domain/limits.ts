// How much a Battle can hold. The inputs keep to these, so a Battle the app
// saves always passes its own check (ADR 0009), and the Battle schemas refuse
// anything past them. Spells and abilities have their own in spellcasting.ts.

/** The most Creatures a Battle can hold. */
export const MAX_CREATURES = 50;

/**
 * The most Creatures a saved Battle is read with. Builds before these limits
 * let a Battle grow past MAX_CREATURES, so loading brings such a save within
 * it (ADR 0012); past this, a save is refused.
 */
export const MAX_STORED_CREATURES = 1000;

/** The longest name, or Alias, a Creature can have. */
export const MAX_CREATURE_NAME_LENGTH = 50;

/** The longest note a Creature can have. */
export const MAX_NOTE_LENGTH = 1000;

/** The most notes a Creature can have. */
export const MAX_NOTES = 50;

/** The most Conditions a Creature can have. */
export const MAX_CONDITIONS = 50;
