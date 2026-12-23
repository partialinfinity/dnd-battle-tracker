import useSrdList from '../../../srd/useSrdList';
import { SpellList } from '../../../../domain/spellcasting';
import { listSpells } from '../../../../srd';
import type { SrdMatch } from './SrdInfo';

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** What an Add form's name matched, if anything: the monster's own entry before a spell. */
export function toSrdMatch(
  own: { name: string } | undefined,
  spell: { id: string; name: string } | null,
  srdMonster: string | null | undefined,
): SrdMatch | null {
  if (own) return { name: own.name, ability: true, ...(srdMonster ? { srdMonster } : {}) };
  return spell && { name: spell.name, srdSpell: spell.id };
}

/**
 * An Add form's search by name: `own`, what the Creature's SRD monster can do,
 * and then the SRD's spells. On a device that reads no SRD it finds nothing,
 * and says nothing of it: a name is typed unprompted.
 */
export default function useSpellSearch<Own extends { name: string }>(name: string, own: Own[]) {
  const searching = name.length >= 2;
  const { items, failed, loading } = useSrdList(listSpells, searching);
  const spells = new SpellList(items ?? []);
  const ownResults = own
    .filter((entry) => searching && entry.name.toLowerCase().includes(name.toLowerCase()))
    .map((entry) => ({ id: `own:${entry.name}`, text: entry.name }));

  return {
    results: [...ownResults, ...spells.search(name)],
    findOwn: (wanted: string) => own.find((entry) => sameName(entry.name, wanted)),
    findSpell: (wanted: string) => spells.find(wanted),
    /** What to say of the search, if anything. */
    message:
      (searching && failed && 'SRD unavailable: it is added as typed.') ||
      (searching && loading && 'Loading SRD spells…') ||
      null,
  };
}
