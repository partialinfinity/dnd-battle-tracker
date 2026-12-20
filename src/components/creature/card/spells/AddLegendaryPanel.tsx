import { useContext, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import ComboboxList from '../../../form/ComboboxList';
import SrdContext from '../../../app/SrdContext';
import useSrdList from '../../../app/useSrdList';
import Stepper from './Stepper';
import DescriptionField from './DescriptionField';
import SrdInfo, { type SrdMatch } from './SrdInfo';
import {
  MAX_LIMITED_USES,
  MAX_SPELL_NAME_LENGTH,
  SpellList,
} from '../../../../domain/spellcasting';
import { getMonster, listSpells, type MonsterLegendaryAction } from '../../../../srd';
import type { PipGroup } from '../../../../display/spellRows';
import type { DisplayedCreature, LegendaryActionDraft } from '../../../../domain/types';

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The Legendary Actions in the stat block of the SRD monster the Creature was created from. */
function useMonsterLegendaryActions(srdMonster: string | null | undefined, loadsSrd: boolean) {
  const [actions, setActions] = useState<MonsterLegendaryAction[]>([]);
  useEffect(() => {
    if (!loadsSrd || !srdMonster) return undefined;
    let current = true;
    getMonster(srdMonster).then(
      ({ legendaryActions = [] }) => current && setActions(legendaryActions),
      () => current && setActions([]),
    );
    return () => {
      current = false;
    };
  }, [srdMonster, loadsSrd]);
  return loadsSrd && srdMonster ? actions : [];
}

/** A Legendary Action's cost and once setting, as the Add and Change forms set them. */
export function LegendaryFields({
  cost,
  oncePerTurn,
  onChange,
}: {
  cost: number;
  oncePerTurn: boolean;
  onChange: (fields: { cost: number; oncePerTurn: boolean }) => void;
}) {
  const id = useId();
  return (
    <div className="spell-fields">
      <div className="spell-field">
        <label htmlFor={`${id}-cost`}>Cost</label>
        <select
          id={`${id}-cost`}
          value={cost}
          onChange={(e) => onChange({ cost: Number(e.target.value), oncePerTurn })}
        >
          {[1, 2, 3].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <div className="spell-field spell-field__check">
        <input
          id={`${id}-once`}
          type="checkbox"
          checked={oncePerTurn}
          onChange={(e) => onChange({ cost, oncePerTurn: e.target.checked })}
        />
        <label htmlFor={`${id}-once`}>Once until its next turn</label>
      </div>
    </div>
  );
}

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
  const loadsSrd = useContext(SrdContext);
  const searching = name.length >= 2;
  const spells = useSrdList(loadsSrd ? listSpells : null, searching);
  const spellList = useMemo(() => new SpellList(spells.items ?? []), [spells.items]);
  const monsterActions = useMonsterLegendaryActions(srdMonster, loadsSrd);
  const srdAction = monsterActions.find((action) => sameName(action.name, name));
  const srdSpell = srdAction ? null : spellList.find(name);

  const results = [
    ...(searching
      ? monsterActions
          .filter((action) => action.name.toLowerCase().includes(name.toLowerCase()))
          .map((action) => ({ id: `action:${action.name}`, text: action.name }))
      : []),
    ...spellList.search(name),
  ];

  const changeName = (value: string | number) => {
    const text = String(value);
    setName(text);
    // The monster's own action says whether it is once until its next turn;
    // a name that stops matching one is homebrew again, and starts off.
    const action = monsterActions.find((a) => sameName(a.name, text));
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
    // The dialog stays open for the next: the name takes the focus back.
    setAdded(srdAction?.name ?? srdSpell?.name ?? name.trim());
    nameRef.current?.focus();
    onAdd({
      ...fields,
      name: srdAction?.name ?? srdSpell?.name ?? name.trim(),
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
      <div className="spell-add--name">
        <ComboboxList
          value={name}
          setValue={changeName}
          list={results}
          id={`${creatureId}-legendary-action`}
          dropdownId={`${creatureId}-legendary-action-dropdown`}
          dropdownLabel="Select spell or action"
          label="Spell or action"
          inputAriaLabel="Spell or action"
          inputAriaLabelItemSelected="Spell or action"
          listAriaLabel="Spell and action search results"
          formHandler={() => add()}
          resetOnSubmit={false}
          spellCheck={false}
          inputRef={nameRef}
        />
        {match && <SrdInfo key={match.name} match={match} />}
      </div>
      <p role="status" className="spell-add--status">
        {!name && added && `Added ${added}`}
        {searching && spells.failed && 'SRD unavailable: it is added as typed.'}
        {searching && spells.loading && 'Loading SRD spells…'}
      </p>
      <LegendaryFields {...fields} onChange={setFields} />
      <DescriptionField value={description} onChange={setDescription} />
      <button type="submit" className="spell-popover--action" disabled={!valid}>
        Add
      </button>
    </form>
  );
}

/** The Legendary Action pool's size, while the Creature has a Legendary Action. */
export function LegendaryPoolStepper({
  pool,
  onSetPool,
}: {
  pool: PipGroup;
  onSetPool: (total: number) => void;
}) {
  return (
    <fieldset className="spell-slots">
      <legend>Legendary Action pool</legend>
      <Stepper
        label="Legendary Action pool size"
        shortLabel="Size"
        value={pool.total}
        min={1}
        max={MAX_LIMITED_USES}
        onChange={onSetPool}
      />
    </fieldset>
  );
}
