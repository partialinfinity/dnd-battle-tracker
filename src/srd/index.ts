/**
 * The SRD's monsters and spells: the only way the app reads them. Lookups are
 * cached, work offline once made, and reject when the SRD can't be read.
 */

import { cached } from './cache';
import { fetchMonster, fetchMonsterList, fetchSpell, fetchSpellList } from './dnd5eapi';
import { monsterListSchema, monsterStatsSchema, spellListSchema, spellTextSchema } from './schema';
import type { MonsterStats, MonsterSummary, SpellSummary, SpellText } from './types';

export type {
  MonsterAbility,
  MonsterLegendaryAction,
  MonsterSpell,
  MonsterStats,
  MonsterSummary,
  SpellsPerDay,
  SpellSummary,
  SpellText,
} from './types';
export { clearMemoryCache as clearSrdCache } from './cache';

export function listMonsters(): Promise<MonsterSummary[]> {
  return cached('monsters', monsterListSchema, fetchMonsterList);
}

export function listSpells(): Promise<SpellSummary[]> {
  return cached('spells', spellListSchema, fetchSpellList);
}

export function getMonster(id: string): Promise<MonsterStats> {
  return cached(`monster:${id}`, monsterStatsSchema, () => fetchMonster(id));
}

/** What a spell does: fetched when first asked for, then kept on this device. */
export function getSpell(id: string): Promise<SpellText> {
  return cached(`spell:${id}`, spellTextSchema, () => fetchSpell(id));
}

/** The notes on how a monster casts one of its spells ("Self only"), if any. */
export function monsterSpellNotes(monster: MonsterStats, srdSpell: string): string | null {
  return Object.hasOwn(monster.spellNotes, srdSpell) ? monster.spellNotes[srdSpell] : null;
}
