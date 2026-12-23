import { useState, useRef, useEffect } from 'react';
import isHotkey from 'is-hotkey';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import Switch from '../../form/Switch';
import { hotkeys } from '../../../hotkeys/hotkeys';
import Name from './Name';
import type { RollableHandle } from '../../form/Rollable';
import { listMonsters } from '../../../srd';
import useWindowEvent from '../../widgets/useWindowEvent';
import useSrdList from '../../srd/useSrdList';
import SrdStatus from './SrdStatus';
import type { NewCreature } from '../../../state/CreatureListManager';
import { armorClassFrom } from '../../../domain/armorClass';
import Initiative from './Initiative';
import HitPoints from './HitPoints';
import Quantity from './Quantity';
import Submit from './Submit';
import ArmorClass from './ArmorClass';
import Alias from './Alias';
import useCreatureForm from './useCreatureForm';

type RollableRef = React.RefObject<RollableHandle | null>;

/** Rolls a field: once for every Creature, or afresh for each. It is there whenever the form submits. */
function rollField(ref: RollableRef, rollEach: boolean) {
  const { roll } = ref.current!;
  if (rollEach) return () => roll();
  const result = roll();
  return () => result;
}

/** As `rollField`, but its number alone: only valid notation submits, so there is one or nothing. */
function rollFieldForResult(ref: RollableRef, rollEach = false) {
  const roll = rollField(ref, rollEach);
  return () => roll().result as number | null;
}

/**
 * The create-creature row: Name · Init · HP · AC · ×Qty · Add, then More options
 * (the roll-each switches and Alias) and a dice hint. `onFold` adds an × that
 * folds it away; `layout` lays it out as a row or as a phone's sheet.
 */
function CreateCreatureForm({
  createCreature,
  onFold,
  focusName = false,
  layout = 'row',
}: {
  createCreature: (creature: NewCreature) => void;
  onFold?: () => void;
  focusName?: boolean;
  layout?: 'row' | 'sheet';
}) {
  const {
    form,
    lookup,
    loadingStats,
    setField,
    toggle,
    setQuantity,
    setName,
    removeStats,
    clear,
    chooseMonster,
  } = useCreatureForm();
  const { name, alias, armorClass, rollEachHp, rollEachInitiative, moreOptions, stats } = form;
  const [modified, setModified] = useState(false);
  const monsters = useSrdList(listMonsters, name.length >= 2);

  const nameInput = useRef<HTMLInputElement>(null);
  const initiativeInput = useRef<RollableHandle>(null);
  const hpInput = useRef<RollableHandle>(null);
  const quantityInput = useRef<RollableHandle>(null);

  useWindowEvent('keydown', (e) => {
    if (isHotkey(hotkeys.createCreature, e)) nameInput.current?.focus();
  });

  useEffect(() => {
    if (focusName) nameInput.current?.focus();
  }, [focusName]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loadingStats) return;
    setModified(false);
    createCreature({
      name,
      alias,
      healthPoints: rollFieldForResult(hpInput, rollEachHp),
      // The field gives the text typed: the Creature keeps a number.
      armorClass: armorClassFrom(armorClass),
      initiative: rollField(initiativeInput, rollEachInitiative),
      quantity: rollFieldForResult(quantityInput)() as number,
      stats,
    });
    clear();
    nameInput.current?.focus();
  };

  const searchState = monsters.failed ? 'failed' : monsters.loading ? 'loading' : null;
  const modifiedModifier = modified ? 'create-creature-form--modified' : '';
  const Chevron = moreOptions ? ChevronUp : ChevronDown;

  return (
    <form
      className={`create-creature-form create-creature-form__${layout} ${modifiedModifier}`}
      aria-label="Add Creature"
      onSubmit={onSubmit}
      onChange={() => setModified(true)}
    >
      <div className="create-creature-form--row">
        <Name
          name={name}
          setName={setName}
          onSelectMonster={chooseMonster}
          monsters={monsters.items ?? []}
          inputRef={nameInput}
          error="Required"
        />
        <Initiative
          initiative={form.initiative}
          handleChange={(e) => setField('initiative', e.target.value)}
          inputRef={initiativeInput}
          error="Number / dice notation"
        />
        <HitPoints
          hp={form.healthPoints}
          setHp={(hp) => setField('healthPoints', hp)}
          creatureStats={stats}
          inputRef={hpInput}
          error="Number greater than 0 / dice notation"
        />
        <ArmorClass
          ac={armorClass}
          handleChange={(e) => setField('armorClass', e.target.value)}
          error="Number greater than 0"
        />
        <Quantity
          quantity={form.quantity}
          handleChange={(e) => setQuantity(e.target.value)}
          error="Required. Number between 1 and 50 / dice notation"
          inputRef={quantityInput}
        />
        <Submit disabled={loadingStats} />
        {onFold && (
          <button
            type="button"
            className="create-creature-form--fold"
            aria-label="Close Add Creature"
            title="Close"
            onClick={onFold}
          >
            <X {...iconProps} />
          </button>
        )}
      </div>
      <SrdStatus
        lookup={lookup}
        statsFrom={stats?.name ?? null}
        search={name.length < 2 ? null : searchState}
        onRemoveStats={() => {
          removeStats();
          nameInput.current?.focus();
        }}
      />
      <div className="create-creature-form--foot">
        <button
          type="button"
          className="create-creature-form--disclose"
          aria-expanded={moreOptions}
          aria-controls="create-creature-form-more"
          onClick={() => toggle('moreOptions')}
        >
          <Chevron {...iconProps} size={16} />
          More options
        </button>
        <span className="create-creature-form--hint">
          Dice work: <code>1d20+2</code> · <code>2d8+4</code>
        </span>
      </div>
      <div
        className="create-creature-form--more"
        id="create-creature-form-more"
        hidden={!moreOptions}
      >
        <Switch
          label="Roll initiative for each"
          checked={rollEachInitiative}
          onChange={() => toggle('rollEachInitiative')}
        />
        <Switch
          label="Roll HP for each"
          checked={rollEachHp}
          onChange={() => toggle('rollEachHp')}
        />
        <Alias alias={alias} handleChange={(e) => setField('alias', e.target.value)} />
      </div>
    </form>
  );
}
export default CreateCreatureForm;
