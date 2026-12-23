import useSrdLookup, { type SrdLookup } from '../../../srd/useSrdLookup';
import { SpellList } from '../../../../domain/spellcasting';
import {
  getMonster,
  getSpell,
  listSpells,
  monsterSpellNotes,
  type SpellText,
} from '../../../../srd';
import type { Spell } from '../../../../domain/types';

/**
 * What the SRD says of a spell, as its details show it. Text is null for a
 * spell the SRD hasn't got. Notes come from its monster's stat block, and so
 * does an ability's text.
 */
type Found = { text: SpellText | null; notes: string | null; ability?: string | null };

export type SpellLookup = SrdLookup<Found>;

/** An ability's text, from the stat block of the monster it came from, matched by name. */
async function lookUpAbility(name: string, srdMonster: string | null): Promise<Found> {
  if (!srdMonster) return { text: null, notes: null, ability: null };
  const { abilities = [], legendaryActions = [] } = await getMonster(srdMonster);
  const key = name.trim().toLowerCase();
  const found = [...abilities, ...legendaryActions].find(
    (ability) => ability.name.toLowerCase() === key,
  );
  return {
    text: null,
    notes: null,
    ability: found?.description || null,
  };
}

async function lookUp({
  name,
  srdSpell,
  srdMonster,
}: Pick<Spell, 'name' | 'srdSpell' | 'srdMonster'>): Promise<Found> {
  // An unlinked spell is matched by its exact name, case ignored (#164).
  const id = srdSpell ?? new SpellList(await listSpells()).find(name)?.id ?? null;
  if (!id) return { text: null, notes: null };
  const pendingNotes = srdMonster
    ? getMonster(srdMonster).then(
        (monster) => monsterSpellNotes(monster, id),
        () => null,
      )
    : Promise.resolve(null);
  const [text, notes] = await Promise.all([getSpell(id), pendingNotes]);
  return { text, notes };
}

/**
 * The SRD text of a spell, or of an ability from its monster's stat block,
 * looked up when its details open and cached on this device (ADR 0006):
 * never saved with the Creature or sent.
 */
export default function useSpellLookup(spell: Spell, isAbility = false): SpellLookup {
  const { name, srdSpell = null, srdMonster = null } = spell;
  // Everything the answer depends on.
  const key = JSON.stringify([isAbility, name, srdSpell, srdMonster]);
  return useSrdLookup(key, () =>
    isAbility ? lookUpAbility(name, srdMonster) : lookUp({ name, srdSpell, srdMonster }),
  );
}
