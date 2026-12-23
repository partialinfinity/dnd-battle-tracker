import { useId } from 'react';

/** A Legendary Action's cost and once setting, as the Add and Change forms set them. */
export default function LegendaryFields({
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
