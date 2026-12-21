import { useState, useRef, useEffect } from 'react';
import isHotkey from 'is-hotkey';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import Switch from '../../form/Switch';
import { hotkeys } from '../../../hotkeys/hotkeys';
import Name, { type MonsterOption } from './Name';
import type { RollableHandle } from '../../form/Rollable';
import { getMonster, listMonsters, type MonsterStats } from '../../../srd';
import useSrdList from '../../app/useSrdList';
import SrdStatus, { type Lookup } from './SrdStatus';
import type { NewCreature } from '../../../state/CreatureListManager';
import { armorClassFrom } from '../../../domain/armorClass';
import Initiative from './Initiative';
import HitPoints from './HitPoints';
import Quantity from './Quantity';
import Submit from './Submit';
import ArmorClass from './ArmorClass';
import Alias from './Alias';

type FormState = {
  name: string;
  initiative: string | number;
  healthPoints: string | number;
  armorClass: string | number;
  quantity: string | number;
  alias: string;
  rollEachInitiative: boolean;
  rollEachHp: boolean;
  moreOptions: boolean;
  stats: MonsterStats | null;
};

/** The fields a monster's stats fill in. */
const STAT_FIELDS = ['healthPoints', 'initiative', 'armorClass'] as const;

function initiativeRoll(modifier: number | null) {
  if (modifier === null) return '';
  if (modifier === 0) return '1d20';
  return `1d20${modifier > 0 ? '+' : ''}${modifier}`;
}

/** What a monster's stats put in each field. */
const statValues = (stats: MonsterStats) => ({
  healthPoints: stats.hitPoints || stats.hitPointsRoll || '',
  initiative: initiativeRoll(stats.initiativeModifier),
  armorClass: stats.armorClass || '',
});

/** The form without its monster's stats. Values typed over them stay. */
function withoutStats(form: FormState): FormState {
  const { stats } = form;
  if (!stats) return form;

  const filled = statValues(stats);
  const next: FormState = { ...form, stats: null };
  for (const field of STAT_FIELDS) {
    const rolled = field === 'healthPoints' && form[field] === stats.hitPointsRoll;
    if (form[field] === filled[field] || rolled) next[field] = '';
  }
  return next;
}

/** More than one Creature, or a dice roll for how many. */
const manyCreatures = (quantity: string) => quantity.includes('d') || parseInt(quantity, 10) > 1;

/**
 * The create-creature row: Name · Init · HP · AC · ×Qty · Add, then More options
 * (the roll-each switches and Alias) and a dice hint. `onFold` adds an × that
 * folds it away; `layout` lays it out as a row or as a phone's sheet.
 */
function CreateCreatureForm({
  createCreature: propsCreateCreature,
  onFold,
  focusName = false,
  layout = 'row',
}: {
  createCreature: (creature: NewCreature) => void;
  onFold?: () => void;
  focusName?: boolean;
  layout?: 'row' | 'sheet';
}) {
  const initialState: FormState = {
    name: '',
    initiative: '',
    healthPoints: '',
    armorClass: '',
    quantity: 1,
    alias: '',
    rollEachInitiative: false,
    rollEachHp: false,
    moreOptions: false,
    stats: null,
  };
  const [state, setState] = useState(initialState);
  const [modified, setModified] = useState(false);
  const [lookup, setLookup] = useState<Lookup>(null);
  // Only the latest lookup may fill the form in.
  const latestLookup = useRef(0);
  const monsters = useSrdList(listMonsters, state.name.length >= 2);
  const loadingStats = !!lookup && !lookup.failed;

  const nameInput = useRef<HTMLInputElement>(null);
  const initiativeInput = useRef<RollableHandle>(null);
  const hpInput = useRef<RollableHandle>(null);
  const quantityInput = useRef<RollableHandle>(null);

  const hotKeyHandler = (e: KeyboardEvent) => {
    if (isHotkey(hotkeys.createCreature, e)) {
      nameInput.current?.focus();
    }
  };

  useEffect(() => {
    if (focusName) nameInput.current?.focus();
  }, [focusName]);

  useEffect(() => {
    window.addEventListener('keydown', hotKeyHandler);
    return () => window.removeEventListener('keydown', hotKeyHandler);
  }, []);

  // The fields clear; the switches and More options stay as they were.
  const resetForm = () => {
    cancelLookup();
    setState(({ rollEachInitiative, rollEachHp, moreOptions }) => ({
      ...initialState,
      rollEachInitiative,
      rollEachHp,
      moreOptions,
    }));
    nameInput.current?.focus();
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.persist();
    setState((prevState) => {
      const newState = { ...prevState };
      // Each field's name is the FormState key it holds.
      (newState as Record<string, unknown>)[event.target.name] = event.target.value;
      // More options opens by itself for more than one Creature.
      if (event.target.name === 'quantity' && manyCreatures(event.target.value)) {
        newState.moreOptions = true;
      }
      return newState;
    });
  };

  const cancelLookup = () => {
    latestLookup.current += 1;
    setLookup(null);
  };

  // A renamed monster keeps its stats; a cleared name drops them.
  const setName = (newName: string) => {
    cancelLookup();
    setState((prevState) => ({
      ...(newName === '' ? withoutStats(prevState) : prevState),
      name: newName,
    }));
  };

  const removeStats = () => {
    setState(withoutStats);
    nameInput.current?.focus();
  };

  const setHp = (newHp: string | number) => {
    setState((prevState) => ({ ...prevState, healthPoints: newHp }));
  };

  // The fields are rendered whenever the form is submitted.
  const rollFieldForResult = (ref: React.RefObject<RollableHandle | null>, rollEach = false) => {
    const { roll } = ref.current!;
    // The form submits only valid notation, so a roll gives a number or nothing.
    if (rollEach) return () => roll().result as number | null;
    const { result } = roll();
    return () => result as number | null;
  };

  const rollField = (ref: React.RefObject<RollableHandle | null>, rollEach: boolean) => {
    const { roll } = ref.current!;
    if (rollEach) return () => roll();
    const result = roll();
    return () => result;
  };

  const createCreature = () => {
    const { name, alias, armorClass, rollEachHp, rollEachInitiative, stats } = state;

    const creature: NewCreature = {
      name,
      alias,
      healthPoints: rollFieldForResult(hpInput, rollEachHp),
      // The field gives the text typed: the Creature keeps a number.
      armorClass: armorClassFrom(armorClass),
      initiative: rollField(initiativeInput, rollEachInitiative),
      quantity: rollFieldForResult(quantityInput)() as number,
      stats,
    };

    propsCreateCreature(creature);

    resetForm();
  };

  const toggleRollEachInitiative = () => {
    setState((prevState) => {
      const { rollEachInitiative } = state;
      const newState = { ...prevState, rollEachInitiative: !rollEachInitiative };
      return newState;
    });
  };

  const toggleRollEachHp = () => {
    setState((prevState) => {
      const { rollEachHp } = state;
      const newState = { ...prevState, rollEachHp: !rollEachHp };
      return newState;
    });
  };

  const onSelectMonster = async ({ id, name }: MonsterOption) => {
    latestLookup.current += 1;
    const thisLookup = latestLookup.current;
    setLookup({ monster: name, failed: false });
    // The last monster's values go now, so anything here later was typed since.
    setState((prevState) => ({
      ...prevState,
      name,
      healthPoints: '',
      initiative: '',
      armorClass: '',
      stats: null,
    }));

    let stats: MonsterStats;
    try {
      stats = await getMonster(id);
    } catch {
      if (thisLookup === latestLookup.current) setLookup({ monster: name, failed: true });
      return;
    }
    if (thisLookup !== latestLookup.current) return;

    setLookup(null);
    setState((prevState) => {
      const filled = statValues(stats);
      const next: FormState = { ...prevState, stats };
      for (const field of STAT_FIELDS) {
        if (prevState[field] === '') next[field] = filled[field];
      }
      return next;
    });
  };

  const {
    name,
    initiative,
    healthPoints,
    armorClass,
    quantity,
    alias,
    rollEachInitiative,
    rollEachHp,
    moreOptions,
  } = state;

  const formOnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // A Creature added now would be missing the stats on their way.
    if (loadingStats) return;
    setModified(false);
    createCreature();
  };

  const formOnChange = () => {
    if (!modified) setModified(true);
  };

  const modifiedModifier = modified ? 'create-creature-form--modified' : '';

  return (
    <form
      className={`create-creature-form create-creature-form__${layout} ${modifiedModifier}`}
      aria-label="Add Creature"
      onSubmit={formOnSubmit}
      onChange={formOnChange}
    >
      <div className="create-creature-form--row">
        <Name
          name={name}
          setName={setName}
          onSelectMonster={onSelectMonster}
          monsters={monsters.items ?? []}
          inputRef={nameInput}
          error="Required"
        />
        <Initiative
          initiative={initiative}
          handleChange={handleChange}
          inputRef={initiativeInput}
          error="Number / dice notation"
        />
        <HitPoints
          hp={healthPoints}
          setHp={setHp}
          creatureStats={state.stats}
          inputRef={hpInput}
          error="Number greater than 0 / dice notation"
        />
        <ArmorClass ac={armorClass} handleChange={handleChange} error="Number greater than 0" />
        <Quantity
          quantity={quantity}
          handleChange={handleChange}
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
        statsFrom={state.stats?.name ?? null}
        search={
          name.length < 2 ? null : monsters.failed ? 'failed' : monsters.loading ? 'loading' : null
        }
        onRemoveStats={removeStats}
      />
      <div className="create-creature-form--foot">
        <button
          type="button"
          className="create-creature-form--disclose"
          aria-expanded={moreOptions}
          aria-controls="create-creature-form-more"
          onClick={() => setState((prev) => ({ ...prev, moreOptions: !prev.moreOptions }))}
        >
          {moreOptions ? (
            <ChevronUp {...iconProps} size={16} />
          ) : (
            <ChevronDown {...iconProps} size={16} />
          )}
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
          onChange={toggleRollEachInitiative}
        />
        <Switch label="Roll HP for each" checked={rollEachHp} onChange={toggleRollEachHp} />
        <Alias alias={alias} handleChange={handleChange} />
      </div>
    </form>
  );
}
export default CreateCreatureForm;
