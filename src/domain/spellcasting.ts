import { getSpells, type ApiReference } from '../client/dnd5eapi';
import type { SpellLevel } from './types';

class SpellList {
  spells: ApiReference[];

  constructor(spells: ApiReference[]) {
    this.spells = spells;
  }

  search(name: string) {
    if (name.length < 2) return [];
    return this.spells
      .filter((spell) => spell.name && spell.name.toLowerCase().includes(name.toLowerCase()))
      .map((spell) => ({
        text: spell.name,
        id: spell.index,
      }));
  }
}

export type { SpellList };

export async function getSpellList() {
  const spells = await getSpells();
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
