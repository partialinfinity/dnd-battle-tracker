// Everything specific to dnd5eapi: its URLs, its field names, and the
// initiative bonus it leaves out. It serves the 2024 rules (SRD 5.2).

import initiativeBonuses from './initiativeBonuses.json';
import type {
  MonsterAbility,
  MonsterLegendaryAction,
  MonsterLimit,
  MonsterSpell,
  MonsterStats,
  MonsterSummary,
  SpellsPerDay,
  SpellSummary,
  SpellText,
} from './types';

const API = 'https://www.dnd5eapi.co/api/2024';
const TIMEOUT = 10_000;

type ApiUsage = { type?: string; times?: number; min_value?: number };

type ApiSpell = {
  name: string;
  index?: string;
  level?: number;
  url?: string;
  usage?: ApiUsage;
  notes?: string;
};

type ApiAction = {
  name?: string;
  desc?: string;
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
  legendary_actions?: ApiAction[];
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

const isUses = (times: unknown): times is number =>
  Number.isInteger(times) && (times as number) >= 1;

/** An entry's limit and uses, as Limited Uses count them, or null for none it can be. */
function limitOf(usage: ApiUsage | undefined): { limit: MonsterLimit; total: number } | null {
  const { type, times, min_value: from } = usage ?? {};
  if (type === 'recharge on roll') {
    // A Recharge is from 2–6 to 6, with one use.
    const valid = typeof from === 'number' && Number.isInteger(from) && from >= 2 && from <= 6;
    return valid ? { limit: { type: 'recharge', from }, total: 1 } : null;
  }
  if (type === 'recharge after rest') {
    return { limit: { type: 'perRest' }, total: isUses(times) ? times : 1 };
  }
  if (type === 'per day' && isUses(times)) return { limit: { type: 'perDay' }, total: times };
  return null;
}

// Legendary Resistance is a per-day ability too, but tracked in its own place (#164).
const LEGENDARY_RESISTANCE = /^legendary resistance\b/i;

/** An entry with a limit and no spells: an ability, such as Fire Breath. */
function abilityOf({ name, desc, usage, spellcasting }: ApiAction): MonsterAbility[] {
  const limited = limitOf(usage);
  if (!limited || !name || LEGENDARY_RESISTANCE.test(name)) return [];
  if ((spellcasting?.spells ?? []).length > 0) return [];
  return [{ name, ...limited, description: typeof desc === 'string' ? desc : '' }];
}

// The SRD says it only in the text, with a straight or a curly apostrophe.
const ONCE_PER_TURN = /can[’']t take this action again until the start of its next turn/i;

function legendaryActionsOf({
  legendary_actions: actions = [],
}: ApiMonster): MonsterLegendaryAction[] {
  return actions.flatMap(({ name, desc }) => {
    if (!name) return [];
    const description = typeof desc === 'string' ? desc : '';
    return [{ name, description, oncePerTurn: ONCE_PER_TURN.test(description) }];
  });
}

/** Legendary Resistance out of lair: its per-day count, not its count in lair. */
function legendaryResistanceOf(actions: ApiAction[]): number | null {
  const resistance = actions.find(({ name }) => name && LEGENDARY_RESISTANCE.test(name));
  const { type, times } = resistance?.usage ?? {};
  return type === 'per day' && isUses(times) ? times : null;
}

function initiativeModifier({ index, dexterity }: ApiMonster) {
  const bonus = (initiativeBonuses as Record<string, number>)[index as string];
  if (bonus !== undefined) return bonus;
  return typeof dexterity === 'number' ? Math.floor((dexterity - 10) / 2) : null;
}

export async function fetchMonster(id: string): Promise<MonsterStats> {
  const monster = (await get(`/monsters/${encodeURIComponent(id)}`)) as ApiMonster;
  if (!monster?.index) throw new Error(`SRD monster ${id} is malformed`);

  // What its Reactions section holds is used as a Reaction (#224).
  const reactions = monster.reactions ?? [];
  const actions = [
    monster.special_abilities,
    monster.actions,
    monster.bonus_actions,
    reactions,
  ].flatMap((section) => section ?? []);
  const readTaggingReactions = <T extends object>(read: (action: ApiAction) => T[]) =>
    actions.flatMap((action) =>
      reactions.includes(action)
        ? read(action).map((item) => ({ ...item, reaction: true }))
        : read(action),
    );
  const armorClass = Array.isArray(monster.armor_class) ? monster.armor_class[0]?.value : null;

  return {
    id: monster.index,
    name: monster.name ?? '',
    hitPoints: monster.hit_points || null,
    hitPointsRoll: monster.hit_points_roll || null,
    armorClass: armorClass ?? null,
    initiativeModifier: initiativeModifier(monster),
    spellsPerDay: readTaggingReactions(actionSpellsPerDay),
    atWill: actions.flatMap(({ spellcasting }) =>
      (spellcasting?.spells ?? [])
        .filter(({ usage }) => usage?.type === 'at will')
        .map(monsterSpell),
    ),
    spellNotes: spellNotes(actions),
    abilities: readTaggingReactions(abilityOf),
    legendaryActions: legendaryActionsOf(monster),
    legendaryResistance: legendaryResistanceOf(actions),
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
    reaction: /\breaction\b/i.test(text(spell.casting_time) ?? ''),
    range: text(spell.range),
    components: components ? `${components}${material ? ` (${material})` : ''}` : null,
    duration: text(spell.duration),
    concentration: spell.concentration === true,
    ritual: spell.ritual === true,
    description: spell.description,
    higherLevel: text(spell.higher_level),
  };
}
