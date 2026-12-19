import { useContext, useMemo, useState, type FormEvent } from 'react';
import ComboboxList from '../../../form/ComboboxList';
import SrdContext from '../../../app/SrdContext';
import useSrdList from '../../../app/useSrdList';
import Stepper from './Stepper';
import SpellUseFields, { spellUse, usesValid, type UsedAs, type UseFields } from './SpellUseFields';
import {
  maxSpellSlots,
  MAX_SPELL_NAME_LENGTH,
  SPELL_LEVELS,
  SpellList,
} from '../../../../domain/spellcasting';
import { listSpells } from '../../../../srd';
import type { Creature, DisplayedCreature, SpellDraft, SpellLevel } from '../../../../domain/types';

/** A spell's name as the SRD list is matched against it: case ignored. */
const nameKey = (name: string) => name.trim().toLowerCase();

/**
 * A row's + panel: an SRD spell search that adds what was typed as homebrew,
 * how it is used, and on the Slots row the slots per level. An SRD spell
 * fills its level.
 */
export default function AddSpellPanel({
  creature,
  usedAs,
  onAdd,
  onSetSlots,
}: {
  creature: DisplayedCreature;
  usedAs: UsedAs;
  onAdd: (spell: SpellDraft) => void;
  onSetSlots: (level: SpellLevel, slots: number) => void;
}) {
  const { id: creatureId } = creature;
  const [name, setName] = useState('');
  const [fields, setFields] = useState<UseFields>({
    usedAs,
    level: null,
    limit: 'perDay',
    rechargeFrom: 6,
    uses: 1,
  });
  // A Controller, on a Player's device, types a spell's name unprompted.
  const loadsSrd = useContext(SrdContext);
  const searching = name.length >= 2;
  const spells = useSrdList(loadsSrd ? listSpells : null, searching);
  const spellList = useMemo(() => new SpellList(spells.items ?? []), [spells.items]);
  const srdSpell = spells.items?.find((spell) => nameKey(spell.name) === nameKey(name)) ?? null;

  const changeName = (value: string | number) => {
    const text = String(value);
    setName(text);
    const match = spells.items?.find((spell) => nameKey(spell.name) === nameKey(text));
    if (match) setFields((current) => ({ ...current, level: match.level }));
  };

  const valid =
    name.trim() !== '' && name.trim().length <= MAX_SPELL_NAME_LENGTH && usesValid(fields);
  const add = (e?: FormEvent) => {
    e?.preventDefault();
    if (!valid) return;
    onAdd({
      ...spellUse(fields),
      name: srdSpell?.name ?? name.trim(),
      ...(srdSpell ? { srdSpell: srdSpell.id } : {}),
    } as SpellDraft);
    setName('');
    setFields((current) => ({ ...current, level: null }));
  };

  const { totalSpellSlots, spellsAndAbilities = [] } = creature as Creature;
  const levelHasSpells = (level: number) =>
    spellsAndAbilities.some((entry) => entry.usedAs === 'slots' && entry.level === level);

  return (
    <>
      <form className="spell-add" onSubmit={add}>
        <ComboboxList
          value={name}
          setValue={changeName}
          list={spellList.search(name)}
          id={`${creatureId}-${usedAs}-spell`}
          dropdownId={`${creatureId}-${usedAs}-spell-dropdown`}
          dropdownLabel="Select spell"
          label="Spell"
          inputAriaLabel="Spell"
          inputAriaLabelItemSelected="Spell"
          listAriaLabel="Spell search results"
          formHandler={() => add()}
          resetOnSubmit={false}
          spellCheck={false}
        />
        <p role="status" className="spell-add--status">
          {searching && spells.failed && 'SRD unavailable: it is added as typed.'}
          {searching && spells.loading && 'Loading SRD spells…'}
        </p>
        <SpellUseFields fields={fields} onChange={setFields} showUsedAs={false} />
        <button type="submit" className="spell-popover--action" disabled={!valid}>
          Add
        </button>
      </form>
      {usedAs === 'slots' && (
        <fieldset className="spell-slots">
          <legend>Slots per level</legend>
          {SPELL_LEVELS.map((level, i) => (
            <Stepper
              key={level}
              label={`${level}-level slots`}
              shortLabel={level}
              value={totalSpellSlots?.[level] ?? 0}
              // A level its spells are cast from keeps a slot.
              min={levelHasSpells(i + 1) ? 1 : 0}
              max={maxSpellSlots[level]}
              onChange={(slots) => onSetSlots(level, slots)}
            />
          ))}
        </fieldset>
      )}
    </>
  );
}
