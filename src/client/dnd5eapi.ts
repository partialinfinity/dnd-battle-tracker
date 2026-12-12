const BASE_API_URL = 'https://www.dnd5eapi.co';

/** An entry in the SRD's list of monsters or spells. */
export type ApiReference = { index: string; name: string; url: string };

export type SrdSpellUsage = { type: string; times?: number };

export type SrdSpecialAbility = {
  name?: string;
  spellcasting?: {
    slots?: Record<string, number>;
    spells?: { name: string; usage?: SrdSpellUsage }[];
  };
};

/** The SRD stats of a monster: only the fields the tracker reads. */
export type MonsterStats = {
  index?: string;
  name?: string;
  hit_points?: number;
  hit_points_roll?: string;
  dexterity?: number;
  armor_class?: { value: number }[];
  special_abilities?: SrdSpecialAbility[];
};

async function getList(path: string): Promise<ApiReference[]> {
  try {
    const response = await fetch(`${BASE_API_URL}${path}`);
    const json = await response.json();
    const { results } = json;
    return results || [];
  } catch {
    return [];
  }
}

export async function getMonsters() {
  return getList('/api/monsters');
}

export async function getMonster(monster: { url?: string }): Promise<MonsterStats> {
  const { url } = monster;
  if (!url) return {};

  try {
    const response = await fetch(`${BASE_API_URL}${url}`);
    return await response.json();
  } catch {
    return {};
  }
}

export async function getSpells() {
  return getList('/api/spells');
}
