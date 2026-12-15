import { listSpells, type SpellSummary } from '../srd';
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
}

export async function getSpellList() {
  // Without the list, searching finds nothing: a spell's name is typed by hand.
  const spells = await listSpells().catch(() => []);
  return new SpellList(spells);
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

export function isSpellLevel(level: string): level is SpellLevel {
  return Object.hasOwn(maxSpellSlots, level);
}

export const maxSpellsPerDay = 4;
