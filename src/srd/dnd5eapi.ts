// Everything specific to dnd5eapi: its URLs, its field names, and the
// initiative bonus it leaves out. It serves the 2024 rules (SRD 5.2).

import initiativeBonuses from './initiativeBonuses.json';
import type {
  MonsterSpell,
  MonsterStats,
  MonsterSummary,
  SpellsPerDay,
  SpellSummary,
} from './types';

const API = 'https://www.dnd5eapi.co/api/2024';
const TIMEOUT = 10_000;

type ApiUsage = { type?: string; times?: number };

type ApiSpell = { name: string; level?: number; url?: string; usage?: ApiUsage };

type ApiAction = {
  usage?: ApiUsage;
  spellcasting?: { spells?: ApiSpell[] };
};

type ApiMonster = {
  index?: string;
  name?: string;
  hit_points?: number;
  hit_points_roll?: string;
  dexterity?: number;
  armor_class?: { value?: number }[];
  special_abilities?: ApiAction[];
  actions?: ApiAction[];
  bonus_actions?: ApiAction[];
  reactions?: ApiAction[];
};

async function get(path: string): Promise<unknown> {
  const response = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new Error(`SRD request failed: ${response.status} ${path}`);
  return response.json();
}

type ApiSummary = { index?: string; name?: string; level?: number };

async function fetchSummaries(resource: 'monsters' | 'spells'): Promise<ApiSummary[]> {
  const { results } = (await get(`/${resource}`)) as { results?: ApiSummary[] };
  if (!Array.isArray(results)) throw new Error(`SRD ${resource} list is malformed`);
  return results.filter(({ index, name }) => index && name);
}

export async function fetchMonsterList(): Promise<MonsterSummary[]> {
  return (await fetchSummaries('monsters')).map(({ index, name }) => ({
    id: index as string,
    name: name as string,
  }));
}

/** Each spell with its level: 0 for a cantrip. */
export async function fetchSpellList(): Promise<SpellSummary[]> {
  return (await fetchSummaries('spells')).map(({ index, name, level }) => ({
    id: index as string,
    name: name as string,
    level: Number.isInteger(level) ? (level as number) : null,
  }));
}

const isPerDay = (usage: ApiUsage | undefined): usage is { type: string; times: number } =>
  usage?.type === 'per day' && typeof usage.times === 'number';

const SPELL_URL = /\/spells\/([^/]+)$/;

function monsterSpell({ name, level, url }: ApiSpell): MonsterSpell {
  return {
    name,
    srdSpell: (typeof url === 'string' && SPELL_URL.exec(url)?.[1]) || null,
    level: Number.isInteger(level) ? (level as number) : null,
  };
}

// A spell's limit is its own, or else its action's: an action that limits several
// spells limits them together.
function actionSpellsPerDay({ usage, spellcasting }: ApiAction): SpellsPerDay[] {
  const spells = spellcasting?.spells ?? [];
  if (spells.length === 0) return [];

  if (spells.some((spell) => spell.usage)) {
    return spells.flatMap((spell) =>
      isPerDay(spell.usage)
        ? [{ name: spell.name, times: spell.usage.times, spells: [monsterSpell(spell)] }]
        : [],
    );
  }

  const name = spells.map((spell) => spell.name).join(' / ');
  return isPerDay(usage) ? [{ name, times: usage.times, spells: spells.map(monsterSpell) }] : [];
}

function initiativeModifier({ index, dexterity }: ApiMonster) {
  const bonus = (initiativeBonuses as Record<string, number>)[index as string];
  if (bonus !== undefined) return bonus;
  return typeof dexterity === 'number' ? Math.floor((dexterity - 10) / 2) : null;
}

export async function fetchMonster(id: string): Promise<MonsterStats> {
  const monster = (await get(`/monsters/${encodeURIComponent(id)}`)) as ApiMonster;
  if (!monster?.index) throw new Error(`SRD monster ${id} is malformed`);

  const actions = [
    monster.special_abilities,
    monster.actions,
    monster.bonus_actions,
    monster.reactions,
  ].flatMap((section) => section ?? []);
  const armorClass = Array.isArray(monster.armor_class) ? monster.armor_class[0]?.value : null;

  return {
    id: monster.index,
    name: monster.name ?? '',
    hitPoints: monster.hit_points || null,
    hitPointsRoll: monster.hit_points_roll || null,
    armorClass: armorClass ?? null,
    initiativeModifier: initiativeModifier(monster),
    spellsPerDay: actions.flatMap(actionSpellsPerDay),
    atWill: actions.flatMap(({ spellcasting }) =>
      (spellcasting?.spells ?? [])
        .filter(({ usage }) => usage?.type === 'at will')
        .map(monsterSpell),
    ),
  };
}
