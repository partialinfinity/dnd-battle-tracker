import type { SpellSummary } from '../srd';
import type { SpellLevel } from './types';

export class SpellList {
  spells: SpellSummary[];

  constructor(spells: SpellSummary[]) {
    this.spells = spells;
  }

  search(name: string) {
    if (name.length < 2) return [];
    return this.spells
      .filter((spell) => spell.name.toLowerCase().includes(name.toLowerCase()))
      .map((spell) => ({
        text: spell.name,
        id: spell.id,
      }));
  }

  /** The SRD spell of exactly this name, case and surrounding spaces ignored. */
  find(name: string): SpellSummary | null {
    const key = name.trim().toLowerCase();
    return this.spells.find((spell) => spell.name.toLowerCase() === key) ?? null;
  }
}

export const maxSpellSlots: Record<SpellLevel, number> = {
  '1st': 4,
  '2nd': 3,
  '3rd': 3,
  '4th': 3,
  '5th': 4, // Warlock has 4 level 5 slots from level 17
  '6th': 2,
  '7th': 2,
  '8th': 1,
  '9th': 1,
};

/** The levels, 1st to 9th. */
export const SPELL_LEVELS = Object.keys(maxSpellSlots) as SpellLevel[];

/** A spell level's name, from 1 for 1st to 9 for 9th. */
export const spellLevelKey = (level: number): SpellLevel => SPELL_LEVELS[level - 1];

export function isSpellLevel(level: string): level is SpellLevel {
  return Object.hasOwn(maxSpellSlots, level);
}

/** The most uses a Limited Use, the Legendary Action pool or Legendary Resistance has. */
export const MAX_LIMITED_USES = 9;

/** The most spells and abilities a Creature can be given. */
export const MAX_SPELLS_AND_ABILITIES = 50;

/** The longest name a spell or ability can have. */
export const MAX_SPELL_NAME_LENGTH = 100;

/** The longest text that can be typed for a spell or ability. */
export const MAX_DESCRIPTION_LENGTH = 1000;
