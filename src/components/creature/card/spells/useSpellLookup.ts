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
  /**
   * Text is null for a spell the SRD hasn't got. Notes come from its monster's
   * stat block, and so does an ability's text.
   */
  | {
      status: 'ready';
      text: SpellText | null;
      notes: string | null;
      ability?: string | null;
      /** The ability is in its monster's Reactions section. */
      abilityReaction?: boolean;
    };

type Found = Omit<Extract<SpellLookup, { status: 'ready' }>, 'status'>;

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
    abilityReaction: !!found && 'reaction' in found && !!found.reaction,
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
  const loadsSrd = useContext(SrdContext);
  const [found, setFound] = useState<SpellLookup>({ status: 'loading' });
  const { name, srdSpell = null, srdMonster = null } = spell;

  useEffect(() => {
    if (!loadsSrd) return undefined;
    let current = true;
    const lookingUp = isAbility
      ? lookUpAbility(name, srdMonster)
      : lookUp({ name, srdSpell, srdMonster });
    lookingUp.then(
      (result) => current && setFound({ status: 'ready', ...result }),
      () => current && setFound({ status: 'unavailable' }),
    );
    return () => {
      current = false;
    };
  }, [loadsSrd, name, srdSpell, srdMonster, isAbility]);

  return loadsSrd ? found : { status: 'none' };
}
