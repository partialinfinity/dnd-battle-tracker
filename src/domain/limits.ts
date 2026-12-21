// How much a Battle can hold. The inputs keep to these, so a Battle the app
// saves always passes its own check (ADR 0009), and the Battle schemas refuse
// anything past them. Spells and abilities have their own in spellcasting.ts.

/** The most Creatures a Battle can hold. */
export const MAX_CREATURES = 50;

/** The longest name, or Alias, a Creature can have. */
export const MAX_CREATURE_NAME_LENGTH = 50;

/** The longest note a Creature can have. */
export const MAX_NOTE_LENGTH = 1000;

/** The most notes a Creature can have. */
export const MAX_NOTES = 50;

/** The most Conditions a Creature can have. */
export const MAX_CONDITIONS = 50;
