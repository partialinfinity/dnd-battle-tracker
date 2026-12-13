import { useState, useContext } from 'react';
import { Plus } from 'lucide-react';
import { iconProps } from '../../../../glyphs/iconProps';
import Input from '../../../../form/Input';
import { maxSpellsPerDay } from '../../../../../domain/spellcasting';
import ComboboxList from '../../../../form/ComboboxList';
import SrdContext from '../../../../app/SrdContext';
import type { Spell as SpellData, Spells as SpellsData } from '../../../../../domain/types';

type SpellsProps = {
  spells?: SpellsData;
  spellProperty: 'used' | 'total';
  creatureId: number;
  id: string;
  defaultValue: string;
  onSpellChange: (creatureId: number, spellKey: string, uses: number) => void;
  useSpellMax?: boolean;
  displayMaxExceeded?: boolean;
};

function Spell({
  spellProperty,
  spellKey,
  spell,
  id,
  creatureId,
  defaultValue,
  onSpellChange,
  useSpellMax,
  displayMaxExceeded,
}: Omit<SpellsProps, 'spells'> & { spellKey: string; spell: SpellData }) {
  const initialValue = Number.isInteger(spell[spellProperty]) ? spell[spellProperty] : defaultValue;
  const [value, setValue] = useState(initialValue);
  const { label, total } = spell;

  const inputId = `${creatureId}-${id}-spells-${spellKey}`;

  const max = useSpellMax && Number.isInteger(total) ? (total as number) : maxSpellsPerDay;
  // The value is the number stored, or the text typed or defaulted.
  const maxExceeded = (value as number) >= max;
  const maxClass = displayMaxExceeded && maxExceeded ? 'spell-slot__max' : '';

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { value: newValue } = event.target;
    setValue(newValue);
    if (newValue !== '') onSpellChange(creatureId, spellKey, parseInt(newValue, 10));
  };

  return (
    <Input
      integer
      min="0"
      max={max}
      spinner
      value={value}
      ariaLabel={label}
      label={label}
      inputId={inputId}
      customClasses={`spell ${maxClass}`}
      handleChange={handleChange}
      disabled={max === 0}
    />
  );
}

function Spells({
  spells,
  spellProperty,
  creatureId,
  id,
  defaultValue,
  onSpellChange,
  useSpellMax,
  displayMaxExceeded,
}: SpellsProps & { spells: SpellsData }) {
  const spellKeys = Object.keys(spells);
  if (spellKeys.length === 0) return null;

  const renderSpell = (key: string) => (
    <li key={key}>
      <Spell
        spellProperty={spellProperty}
        spellKey={key}
        spell={spells[key]}
        id={id}
        creatureId={creatureId}
        defaultValue={defaultValue}
        onSpellChange={onSpellChange}
        useSpellMax={useSpellMax}
        displayMaxExceeded={displayMaxExceeded}
      />
    </li>
  );

  return (
    <ul aria-label="Spells" className="spell-list">
      {spellKeys.map(renderSpell)}
    </ul>
  );
}

export default function SpellList({
  spells,
  spellProperty,
  addSpell,
  creatureId,
  creatureName,
  id,
  defaultValue,
  onSpellChange,
  useSpellMax,
  displayMaxExceeded,
}: SpellsProps & {
  addSpell: (creatureId: number, spell: string) => void;
  creatureName: string;
}) {
  const [name, setName] = useState('');
  // The Dungeon Master app provides the SRD around every creature toolbar.
  const { spellList } = useContext(SrdContext)!;
  const spellRightControls = {
    rightTitle: 'Add spell',
    RightSubmitIcon: <Plus {...iconProps} />,
  };

  const handleSubmit = () => addSpell(creatureId, name);

  return (
    <div>
      <div className="spellcasting-spell-input">
        <ComboboxList
          value={name}
          setValue={setName}
          list={spellList.search(name)}
          id={`${creatureId}-${id}-spells`}
          dropdownId={`${creatureId}-${id}-spells-dropdown`}
          dropdownLabel="Select spell"
          label="Spells"
          listAriaLabel="Spell search results"
          inputAriaLabel={`Add spells for ${creatureName}`}
          inputAriaLabelItemSelected={`Add spells for ${creatureName}`}
          rightControls={spellRightControls}
          rightControlsItemSelected={spellRightControls}
          handleSubmit={handleSubmit}
          formHandler={handleSubmit}
          spellCheck={false}
        />
      </div>
      <Spells
        spells={spells ?? {}}
        spellProperty={spellProperty}
        creatureId={creatureId}
        id={id}
        defaultValue={defaultValue}
        onSpellChange={onSpellChange}
        useSpellMax={useSpellMax}
        displayMaxExceeded={displayMaxExceeded}
      />
    </div>
  );
}
