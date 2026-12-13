import { ChevronDown, ChevronUp } from 'lucide-react';

export type TiePosition = { first: boolean; last: boolean };

const chevron = { size: 16, strokeWidth: 2, 'aria-hidden': true } as const;

/** "TIE" beside the Init chip, with ↑/↓ to order the Creature in its tie. */
export default function TieControls({
  name,
  tie,
  onMove,
}: {
  name: string;
  tie: TiePosition;
  /** Absent in a Player Session, which only shows the tie. */
  onMove?: (direction: 'up' | 'down') => void;
}) {
  return (
    <span className="tie-controls">
      <span className="tie-controls--label" title="Tied on initiative">
        TIE
      </span>
      {onMove && (
        <>
          <button
            type="button"
            className="tie-controls--button"
            aria-label={`Move ${name} up the tie`}
            title="Move up the tie"
            disabled={tie.first}
            onClick={() => onMove('up')}
          >
            <ChevronUp {...chevron} />
          </button>
          <button
            type="button"
            className="tie-controls--button"
            aria-label={`Move ${name} down the tie`}
            title="Move down the tie"
            disabled={tie.last}
            onClick={() => onMove('down')}
          >
            <ChevronDown {...chevron} />
          </button>
        </>
      )}
    </span>
  );
}
