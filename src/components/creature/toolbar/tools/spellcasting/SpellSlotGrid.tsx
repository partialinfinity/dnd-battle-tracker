import { useState } from 'react';
import Input from '../../../../form/Input';
import type { SpellLevel, SpellSlots } from '../../../../../domain/types';

type SpellSlotGridProps = {
  id: string;
  creatureId: number;
  defaultValue: string;
  values?: SpellSlots | null;
  defaultMaxValues: SpellSlots;
  maxValues?: SpellSlots | null;
  addSpellSlots: (creatureId: number, level: SpellLevel, slots: number) => void;
  displayMaxExceeded?: boolean;
};

function SpellSlot({
  level,
  id,
  creatureId,
  defaultValue,
  values,
  defaultMaxValues,
  maxValues,
  addSpellSlots,
  displayMaxExceeded,
}: SpellSlotGridProps & { level: SpellLevel }) {
  const slots = values?.[level]?.toString();
  const initialValue = slots || defaultValue;
  const [value, setValue] = useState(initialValue);

  const inputId = `${creatureId}-${id}-spell-slots-${level}`;
  const max = maxValues?.[level]?.toString() || defaultMaxValues[level]?.toString();
  // Compared as text, as it always has been.
  const maxExceeded = value >= (max as string);
  const maxClass = displayMaxExceeded && maxExceeded ? 'spell-slot__max' : '';

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { value: newValue } = event.target;
    setValue(newValue);
    if (newValue !== '') addSpellSlots(creatureId, level, parseInt(newValue, 10));
  };

  return (
    <Input
      integer
      min="0"
      max={max}
      spinner
      value={value}
      ariaLabel={`${level} Level`}
      label={`${level} Lvl`}
      inputId={inputId}
      customClasses={`spell-slot ${maxClass}`}
      handleChange={handleChange}
      disabled={max === '0'}
    />
  );
}

function SpellSlotRow({ row, ...props }: SpellSlotGridProps & { row: SpellLevel[] }) {
  return (
    <div className="spell-slot-row">
      {row.map((level) => (
        <SpellSlot key={level} level={level} {...props} />
      ))}
    </div>
  );
}

export default function SpellSlotGrid(props: SpellSlotGridProps) {
  const row1: SpellLevel[] = ['1st', '2nd', '3rd'];
  const row2: SpellLevel[] = ['4th', '5th', '6th'];
  const row3: SpellLevel[] = ['7th', '8th', '9th'];
  return (
    <div className="spell-slot-grid">
      <SpellSlotRow row={row1} {...props} />
      <SpellSlotRow row={row2} {...props} />
      <SpellSlotRow row={row3} {...props} />
    </div>
  );
}
