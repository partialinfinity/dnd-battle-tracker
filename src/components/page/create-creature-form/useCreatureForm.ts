import { useRef, useState } from 'react';
import {
  cleared,
  EMPTY_FORM,
  forMonster,
  renamed,
  withoutStats,
  withQuantity,
  withStats,
  type CreatureForm,
} from './creatureForm';
import type { MonsterOption } from './Name';
import type { Lookup } from './SrdStatus';
import { getMonster } from '../../../srd';

/**
 * The Add Creature form's values, and the lookup that fills them in from a
 * chosen SRD monster. Only the latest choice may fill the form: naming it
 * anything else, or clearing it, drops a lookup still on its way.
 */
export default function useCreatureForm() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [lookup, setLookup] = useState<Lookup>(null);
  const latestLookup = useRef(0);

  const cancelLookup = () => {
    latestLookup.current += 1;
    setLookup(null);
  };

  return {
    form,
    lookup,
    /** Stats are on their way: a Creature added now would be missing them. */
    loadingStats: !!lookup && !lookup.failed,
    setField: <Field extends keyof CreatureForm>(field: Field, value: CreatureForm[Field]) =>
      setForm((current) => ({ ...current, [field]: value })),
    toggle: (field: 'rollEachInitiative' | 'rollEachHp' | 'moreOptions') =>
      setForm((current) => ({ ...current, [field]: !current[field] })),
    setQuantity: (quantity: string) => setForm((current) => withQuantity(current, quantity)),
    setName: (name: string) => {
      cancelLookup();
      setForm((current) => renamed(current, name));
    },
    removeStats: () => setForm(withoutStats),
    clear: () => {
      cancelLookup();
      setForm(cleared);
    },
    chooseMonster: async ({ id, name }: MonsterOption) => {
      latestLookup.current += 1;
      const thisLookup = latestLookup.current;
      const isLatest = () => thisLookup === latestLookup.current;
      setLookup({ monster: name, failed: false });
      // The last monster's values go now, so anything here later was typed since.
      setForm((current) => forMonster(current, name));
      try {
        const stats = await getMonster(id);
        if (!isLatest()) return;
        setLookup(null);
        setForm((current) => withStats(current, stats));
      } catch {
        if (isLatest()) setLookup({ monster: name, failed: true });
      }
    },
  };
}
