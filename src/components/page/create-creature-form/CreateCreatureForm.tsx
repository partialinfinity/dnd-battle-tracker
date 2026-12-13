import { useState, useRef, useEffect } from 'react';
import isHotkey from 'is-hotkey';
import { hotkeys } from '../../../hotkeys/hotkeys';
import getMonster from '../../../domain/monster';
import Name, { type MonsterOption } from './Name';
import type { RollableHandle } from '../../form/Rollable';
import type { MonsterStats } from '../../../client/dnd5eapi';
import type { NewCreature } from '../../../state/CreatureListManager';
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
  dexterityModifier: number;
  stats: MonsterStats | null;
};

function CreateCreatureForm({
  createCreature: propsCreateCreature,
}: {
  createCreature: (creature: NewCreature) => void;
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
    dexterityModifier: 0,
    stats: null,
  };
  const [state, setState] = useState(initialState);
  const [modified, setModified] = useState(false);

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
    window.addEventListener('keydown', hotKeyHandler);
    return () => window.removeEventListener('keydown', hotKeyHandler);
  }, []);

  const resetForm = () => {
    setState(initialState);
    nameInput.current?.focus();
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.persist();
    setState((prevState) => {
      const newState = { ...prevState };
      // Each field's name is the FormState key it holds.
      (newState as Record<string, unknown>)[event.target.name] = event.target.value;
      return newState;
    });
  };

  const setName = (newName: string) => {
    setState((prevState) => ({ ...prevState, name: newName }));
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
      armorClass,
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

  const getInitiative = (dexterity: number | undefined, dexterityModifier: number) => {
    if (dexterity === undefined) return '';

    const d20 = '1d20';
    if (dexterityModifier === 0) return d20;
    const sign = dexterityModifier > 0 ? '+' : '';
    return `${d20}${sign}${dexterityModifier}`;
  };

  const onSelectMonster = async (monsterData: MonsterOption) => {
    const monster = await getMonster(monsterData);
    const { name, hp, hpRoll, dexterity, dexterityModifier, armorClass, stats } = monster;

    setState((prevState) => ({
      ...prevState,
      name,
      healthPoints: hp || hpRoll || '',
      initiative: getInitiative(dexterity, dexterityModifier),
      dexterityModifier,
      armorClass: armorClass || '',
      stats,
    }));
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
  } = state;

  const formOnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setModified(false);
    createCreature();
  };

  const formOnChange = () => {
    if (!modified) setModified(true);
  };

  const modifiedModifier = modified ? 'create-creature-form--modified' : '';

  return (
    <form
      className={`create-creature-form ${modifiedModifier}`}
      onSubmit={formOnSubmit}
      onChange={formOnChange}
    >
      <Name
        name={name}
        setName={setName}
        onSelectMonster={onSelectMonster}
        inputRef={nameInput}
        error="Required"
      />
      <Initiative
        initiative={initiative}
        handleChange={handleChange}
        rollEachInitiative={rollEachInitiative}
        toggleRollEachInitiative={toggleRollEachInitiative}
        inputRef={initiativeInput}
        error="Number / dice notation"
      />
      <HitPoints
        hp={healthPoints}
        setHp={setHp}
        creatureStats={state.stats}
        inputRef={hpInput}
        error="Number greater than 0 / dice notation"
        rollEachHp={rollEachHp}
        toggleRollEachHp={toggleRollEachHp}
      />
      <ArmorClass ac={armorClass} handleChange={handleChange} error="Number greater than 0" />
      <Quantity
        quantity={quantity}
        handleChange={handleChange}
        error="Required. Number between 1 and 50 / dice notation"
        inputRef={quantityInput}
      />
      <Alias alias={alias} handleChange={handleChange} />
      <Submit />
    </form>
  );
}

export default CreateCreatureForm;
