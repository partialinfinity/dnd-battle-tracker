import { useContext, useEffect, useState } from 'react';
import SrdContext from '../../../app/SrdContext';
import { SpellList } from '../../../../domain/spellcasting';
import {
  getMonster,
  getSpell,
  listSpells,
  monsterSpellNotes,
  type SpellText,
} from '../../../../srd';
import type { Spell } from '../../../../domain/types';

/** What the SRD says of a spell, as its details show it. */
export type SpellLookup =
  /** This device doesn't read the SRD. */
  | { status: 'none' }
  | { status: 'loading' }
  /** The lookup failed: it is tried again the next time the details open. */
  | { status: 'unavailable' }
  /** Text is null for a spell the SRD hasn't got. Notes come from its monster's stat block. */
  | { status: 'ready'; text: SpellText | null; notes: string | null };

async function lookUp({
  name,
  srdSpell,
  srdMonster,
}: Pick<Spell, 'name' | 'srdSpell' | 'srdMonster'>) {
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
 * The SRD text of a spell, looked up when its details open and cached on this
 * device (ADR 0006): never saved with the Creature or sent.
 */
export default function useSpellLookup(spell: Spell): SpellLookup {
  const loadsSrd = useContext(SrdContext);
  const [found, setFound] = useState<SpellLookup>({ status: 'loading' });
  const { name, srdSpell = null, srdMonster = null } = spell;

  useEffect(() => {
    if (!loadsSrd) return undefined;
    let current = true;
    lookUp({ name, srdSpell, srdMonster }).then(
      (result) => current && setFound({ status: 'ready', ...result }),
      () => current && setFound({ status: 'unavailable' }),
    );
    return () => {
      current = false;
    };
  }, [loadsSrd, name, srdSpell, srdMonster]);

  return loadsSrd ? found : { status: 'none' };
}
