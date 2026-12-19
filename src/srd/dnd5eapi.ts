// Everything specific to dnd5eapi: its URLs, its field names, and the
// initiative bonus it leaves out. It serves the 2024 rules (SRD 5.2).

import initiativeBonuses from './initiativeBonuses.json';
import type {
  MonsterSpell,
  MonsterStats,
  MonsterSummary,
  SpellsPerDay,
  SpellSummary,
  SpellText,
} from './types';

const API = 'https://www.dnd5eapi.co/api/2024';
const TIMEOUT = 10_000;

type ApiUsage = { type?: string; times?: number };

type ApiSpell = {
  name: string;
  index?: string;
  level?: number;
  url?: string;
  usage?: ApiUsage;
  notes?: string;
};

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
    level: levelOf(level),
  }));
}

const isPerDay = (usage: ApiUsage | undefined): usage is { type: string; times: number } =>
  usage?.type === 'per day' && typeof usage.times === 'number';

const SPELL_URL = /\/spells\/([^/]+)$/;

/** A spell's level: 0 for a cantrip, null if not given. */
const levelOf = (level: unknown) => (Number.isInteger(level) ? (level as number) : null);

const spellId = ({ index, url }: ApiSpell) =>
  index || (typeof url === 'string' && SPELL_URL.exec(url)?.[1]) || null;

function monsterSpell(spell: ApiSpell): MonsterSpell {
  const { name, level } = spell;
  return {
    name,
    srdSpell: spellId(spell),
    level: levelOf(level),
  };
}

/** Each spell's notes ("Self only"), by its SRD id, whatever its limit. */
function spellNotes(actions: ApiAction[]): Record<string, string> {
  return Object.fromEntries(
    actions
      .flatMap(({ spellcasting }) => spellcasting?.spells ?? [])
      .flatMap((spell) => {
        const id = spellId(spell);
        const notes = typeof spell.notes === 'string' ? spell.notes.trim() : '';
        return id && notes ? [[id, notes]] : [];
      }),
  );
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
    spellNotes: spellNotes(actions),
  };
}

type ApiSpellText = {
  index?: string;
  name?: string;
  level?: number;
  school?: { name?: string };
  casting_time?: string;
  range?: string;
  components?: string[];
  material?: string;
  duration?: string;
  concentration?: boolean;
  ritual?: boolean;
  description?: string;
  higher_level?: string;
};

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);

export async function fetchSpell(id: string): Promise<SpellText> {
  const spell = (await get(`/spells/${encodeURIComponent(id)}`)) as ApiSpellText;
  if (!spell?.index || typeof spell.description !== 'string') {
    throw new Error(`SRD spell ${id} is malformed`);
  }
  const components = Array.isArray(spell.components) ? spell.components.join(', ') : '';
  const material = text(spell.material);
  return {
    id: spell.index,
    name: spell.name ?? '',
    level: levelOf(spell.level),
    school: text(spell.school?.name),
    castingTime: text(spell.casting_time),
    range: text(spell.range),
    components: components ? `${components}${material ? ` (${material})` : ''}` : null,
    duration: text(spell.duration),
    concentration: spell.concentration === true,
    ritual: spell.ritual === true,
    description: spell.description,
    higherLevel: text(spell.higher_level),
  };
}
