/**
 * The SRD's monsters and spells: the only way the app reads them. Lookups are
 * cached, work offline once made, and reject when the SRD can't be read.
 */

import { cached } from './cache';
import { fetchList, fetchMonster } from './dnd5eapi';
import type { MonsterStats, MonsterSummary, SpellSummary } from './types';

export type { MonsterStats, MonsterSummary, SpellsPerDay, SpellSummary } from './types';
export { clearMemoryCache as clearSrdCache } from './cache';

export function listMonsters(): Promise<MonsterSummary[]> {
  return cached('monsters', () => fetchList('monsters'));
}

export function listSpells(): Promise<SpellSummary[]> {
  return cached('spells', () => fetchList('spells'));
}

export function getMonster(id: string): Promise<MonsterStats> {
  return cached(`monster:${id}`, () => fetchMonster(id));
}
