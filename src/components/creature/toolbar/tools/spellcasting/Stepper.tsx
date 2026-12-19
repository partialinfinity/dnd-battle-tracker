import { Minus, Plus } from 'lucide-react';

const icon = { size: 16, strokeWidth: 2, 'aria-hidden': true } as const;

/** − value +, for one count with a range: a level's slots, a spell's uses per day. */
export default function Stepper({
  label,
  shortLabel,
  value,
  min = 0,
  max,
  onChange,
}: {
  /** The count's full name, like "1st-level slots". */
  label: string;
  /** What's shown beside it, like "1st". */
  shortLabel: string;
  value: number;
  /** The fewest it goes down to: 0 unless said. */
  min?: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span className="stepper--label" aria-hidden="true">
        {shortLabel}
      </span>
      <button
        type="button"
        className="stepper--button"
        aria-label={`Fewer ${label}`}
        title="Fewer"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus {...icon} />
      </button>
      <output className="stepper--value" aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        className="stepper--button"
        aria-label={`More ${label}`}
        title={value >= max ? `At most ${max}` : 'More'}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus {...icon} />
      </button>
    </div>
  );
}
