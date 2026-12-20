import { useContext, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import ComboboxList from '../../../form/ComboboxList';
import SrdContext from '../../../app/SrdContext';
import useSrdList from '../../../app/useSrdList';
import Stepper from './Stepper';
import DescriptionField from './DescriptionField';
import SrdInfo from '../../../../prototype-card-rows/SrdInfo';
import SpellUseFields, {
  limitedUse,
  spellUse,
  usesValid,
  type UsedAs,
  type UseFields,
} from './SpellUseFields';
import {
  maxSpellSlots,
  MAX_SPELL_NAME_LENGTH,
  SPELL_LEVELS,
  SpellList,
} from '../../../../domain/spellcasting';
import { getMonster, listSpells, type MonsterAbility } from '../../../../srd';
import { levelHasSlotSpells } from '../../../../state/SpellsAndAbilitiesManager';
import { rechargeFrom } from '../../../../state/RechargeManager';
import type {
  AbilityDraft,
  DisplayedCreature,
  SpellDraft,
  SpellLevel,
} from '../../../../domain/types';

/** What the Limited row adds: a spell, or an ability that isn't one. */
type Kind = 'spell' | 'ability';

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The limited abilities in the stat block of the SRD monster a Creature was
 * created from: none for one without (homebrew, an old save, or a Controller's
 * Creature with an Alias, which is sent without its monster).
 */
function useMonsterAbilities(srdMonster: string | null | undefined, wanted: boolean) {
  const [abilities, setAbilities] = useState<MonsterAbility[]>([]);
  useEffect(() => {
    if (!wanted || !srdMonster) return undefined;
    let current = true;
    getMonster(srdMonster).then(
      ({ abilities: found = [] }) => current && setAbilities(found),
      () => current && setAbilities([]),
    );
    return () => {
      current = false;
    };
  }, [srdMonster, wanted]);
  return wanted && srdMonster ? abilities : [];
}

/** An SRD ability's limit and uses, as the form's fields hold them. */
function abilityFields({ limit, total }: MonsterAbility): Partial<UseFields> {
  return {
    level: null,
    limit: limit.type,
    rechargeFrom: rechargeFrom(limit),
    uses: total,
  };
}

/**
 * A row's + panel: an SRD spell search that adds what was typed as homebrew,
 * how it is used, and on the Slots row the slots per level. An SRD spell
 * fills its level. On the Limited row it also lists the abilities of the
 * Creature's SRD monster, which fill their limit, and adds what was typed as
 * a homebrew ability when Add as says so.
 */
export default function AddSpellPanel({
  creature,
  usedAs,
  onAdd,
  onAddAbility,
  onSetSlots,
  countsFirst = false,
  part,
}: {
  countsFirst?: boolean;
  part?: 'form' | 'slots';
  creature: DisplayedCreature;
  usedAs: UsedAs;
  onAdd: (spell: SpellDraft) => void;
  onAddAbility: (ability: AbilityDraft) => void;
  onSetSlots: (level: SpellLevel, slots: number) => void;
}) {
  const { id: creatureId, srdMonster } = creature;
  const kindId = useId();
  const limited = usedAs === 'limitedUse';
  const [name, setName] = useState('');
  const [added, setAdded] = useState('');
  const [kind, setKind] = useState<Kind>('spell');
  const [description, setDescription] = useState('');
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
  const abilities = useMonsterAbilities(srdMonster, loadsSrd && limited);
  const srdAbility = kind === 'ability' ? abilities.find((a) => sameName(a.name, name)) : undefined;
  const srdSpell = kind === 'spell' ? spellList.find(name) : null;

  const results = [
    ...(searching
      ? abilities
          .filter((ability) => ability.name.toLowerCase().includes(name.toLowerCase()))
          .map((ability) => ({ id: `ability:${ability.name}`, text: ability.name }))
      : []),
    ...spellList.search(name),
  ];

  const changeName = (value: string | number) => {
    const text = String(value);
    setName(text);
    // A name of the monster's ability, or of an SRD spell, says which it is.
    const ability = abilities.find((a) => sameName(a.name, text));
    const match = spellList.find(text);
    if (ability) {
      setKind('ability');
      setFields((current) => ({ ...current, ...abilityFields(ability) }));
    } else if (match) {
      setKind('spell');
      setFields((current) => ({ ...current, level: match.level }));
    }
  };

  const pick = srdAbility
    ? { name: srdAbility.name, srdMonster: srdMonster ?? undefined, ability: true }
    : srdSpell
      ? { name: srdSpell.name, srdSpell: srdSpell.id }
      : null;
  const valid =
    name.trim() !== '' && name.trim().length <= MAX_SPELL_NAME_LENGTH && usesValid(fields);
  const add = (e?: FormEvent) => {
    e?.preventDefault();
    if (!valid) return;
    setAdded(name.trim());
    document.getElementById(`combobox-${creatureId}-${usedAs}-spell`)?.focus();
    const typed = description.trim() ? { description } : {};
    if (kind === 'ability') {
      onAddAbility({
        name: srdAbility?.name ?? name.trim(),
        ...limitedUse(fields),
        ...(srdAbility && srdMonster ? { srdMonster } : {}),
        ...typed,
      });
    } else {
      onAdd({
        ...spellUse(fields),
        name: srdSpell?.name ?? name.trim(),
        ...(srdSpell ? { srdSpell: srdSpell.id } : {}),
        ...typed,
      });
    }
    setName('');
    setDescription('');
    setKind('spell');
    setFields((current) => ({ ...current, level: null }));
  };

  const { totalSpellSlots, spellsAndAbilities } = creature;
  const label = limited ? 'Spell or ability' : 'Spell';

  const form = (
    <form className="spell-add" onSubmit={add}>
      <div className="proto-name">
        <ComboboxList
          value={name}
          setValue={changeName}
          list={results}
          id={`${creatureId}-${usedAs}-spell`}
          dropdownId={`${creatureId}-${usedAs}-spell-dropdown`}
          dropdownLabel={limited ? 'Select spell or ability' : 'Select spell'}
          label={label}
          inputAriaLabel={label}
          inputAriaLabelItemSelected={label}
          listAriaLabel={limited ? 'Spell and ability search results' : 'Spell search results'}
          formHandler={() => add()}
          resetOnSubmit={false}
          spellCheck={false}
        />
        {pick && <SrdInfo key={pick.name} pick={pick} />}
      </div>
      <p role="status" className="spell-add--status">
        {!name && added && `Added ${added}`}
        {searching && spells.failed && 'SRD unavailable: it is added as typed.'}
        {searching && spells.loading && 'Loading SRD spells…'}
      </p>
      {limited && (
        <div className="spell-field">
          <label htmlFor={kindId}>Add as</label>
          <select
            id={kindId}
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as Kind);
              setFields((current) => ({ ...current, level: null }));
            }}
          >
            <option value="spell">Spell</option>
            <option value="ability">Ability</option>
          </select>
        </div>
      )}
      <SpellUseFields fields={fields} onChange={setFields} ability={kind === 'ability'} />
      <DescriptionField value={description} onChange={setDescription} />
      <button type="submit" className="spell-popover--action" disabled={!valid}>
        Add
      </button>
    </form>
  );
  const slots = usedAs === 'slots' && (
    <fieldset className="spell-slots">
      <legend>Slots per level</legend>
      {SPELL_LEVELS.map((level, i) => (
        <Stepper
          key={level}
          label={`${level}-level slots`}
          shortLabel={level}
          value={totalSpellSlots?.[level] ?? 0}
          // A level its spells are cast from keeps a slot.
          min={levelHasSlotSpells(spellsAndAbilities, i + 1) ? 1 : 0}
          max={maxSpellSlots[level]}
          onChange={(slots) => onSetSlots(level, slots)}
        />
      ))}
    </fieldset>
  );
  if (part) return part === 'form' ? form : slots;
  return countsFirst && usedAs === 'slots' ? (
    <>
      {slots}
      <h4 className="proto-heading">Add a spell</h4>
      {form}
    </>
  ) : (
    <>
      {form}
      {slots}
    </>
  );
}
