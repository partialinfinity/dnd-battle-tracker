import { useRef, useState, type FormEvent } from 'react';
import useSrdLookup from '../../../srd/useSrdLookup';
import DescriptionField from './DescriptionField';
import LegendaryFields from './LegendaryFields';
import SpellNameField from './SpellNameField';
import type { SrdMatch } from './SrdInfo';
import useSpellSearch from './useSpellSearch';
import { MAX_SPELL_NAME_LENGTH } from '../../../../domain/spellcasting';
import { getMonster } from '../../../../srd';
import type { DisplayedCreature, LegendaryActionDraft } from '../../../../domain/types';

/**
 * The Legendary tab's Add form: a search of the monster's own Legendary
 * Actions and SRD spells that adds what was typed as homebrew, with its cost
 * (1 to 3) and once setting. After Add it clears for the next.
 */
export default function AddLegendaryPanel({
  creature,
  onAdd,
}: {
  creature: DisplayedCreature;
  onAdd: (action: LegendaryActionDraft) => void;
}) {
  const { id: creatureId, srdMonster } = creature;
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [added, setAdded] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState({ cost: 1, oncePerTurn: false });
  const monster = useSrdLookup(srdMonster, getMonster);
  const search = useSpellSearch(name, monster.value?.legendaryActions ?? []);
  const srdAction = search.findOwn(name);
  const srdSpell = srdAction ? null : search.findSpell(name);

  const changeName = (text: string) => {
    setName(text);
    // The monster's own action says whether it is once until its next turn;
    // a name that stops matching one is homebrew again, and starts off.
    const action = search.findOwn(text);
    if (action) setFields((current) => ({ ...current, oncePerTurn: action.oncePerTurn }));
    else if (srdAction) setFields((current) => ({ ...current, oncePerTurn: false }));
  };

  const match: SrdMatch | null = srdAction
    ? { name: srdAction.name, ability: true, ...(srdMonster ? { srdMonster } : {}) }
    : srdSpell
      ? { name: srdSpell.name, srdSpell: srdSpell.id }
      : null;
  const valid = name.trim() !== '' && name.trim().length <= MAX_SPELL_NAME_LENGTH;
  const add = (e?: FormEvent) => {
    e?.preventDefault();
    if (!valid) return;
    const addedName = match?.name ?? name.trim();
    // The dialog stays open for the next: the name takes the focus back.
    setAdded(addedName);
    nameRef.current?.focus();
    onAdd({
      ...fields,
      name: addedName,
      ...(srdAction && srdMonster ? { srdMonster } : {}),
      ...(srdSpell ? { srdSpell: srdSpell.id, level: srdSpell.level } : {}),
      ...(description.trim() ? { description } : {}),
    });
    setName('');
    setDescription('');
    setFields({ cost: 1, oncePerTurn: false });
  };

  return (
    <form className="spell-add" onSubmit={add}>
      <SpellNameField
        id={`${creatureId}-legendary-action`}
        label="Spell or action"
        selectLabel="Select spell or action"
        resultsLabel="Spell and action search results"
        name={name}
        onChange={changeName}
        onSubmit={() => add()}
        results={search.results}
        match={match}
        added={added}
        message={search.message}
        inputRef={nameRef}
      />
      <LegendaryFields {...fields} onChange={setFields} />
      <DescriptionField value={description} onChange={setDescription} />
      <button type="submit" className="spell-popover--action" disabled={!valid}>
        Add
      </button>
    </form>
  );
}
