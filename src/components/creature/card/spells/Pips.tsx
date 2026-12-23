import { Crown, Shield } from 'lucide-react';
import { isAvailable, pipName, type PipGroup } from '../../../../display/spellRows';

const icon = { size: 14, strokeWidth: 2, 'aria-hidden': true } as const;

function PipIcon({ kind }: { kind: PipGroup['kind'] }) {
  if (kind === 'legendaryActions') return <Crown {...icon} />;
  if (kind === 'legendaryResistance') return <Shield {...icon} />;
  return null;
}

/** Dots, diamonds, crowns or shields: one that is available is used, a spent one restored. */
export default function Pips({
  pips,
  disabled,
  onTap,
}: {
  pips: PipGroup;
  /** Greyed out, with why. */
  disabled: string | false;
  /** Absent where they can't be changed: they are read out as a count. */
  onTap?: (pips: PipGroup, index: number) => void;
}) {
  const pip = (_: unknown, i: number) => {
    const available = isAvailable(pips, i);
    const className = `spell-pip${available ? ' spell-pip__available' : ''}`;
    if (!onTap) {
      return (
        <span key={i} className={className} aria-hidden="true">
          <PipIcon kind={pips.kind} />
        </span>
      );
    }
    return (
      <button
        key={i}
        type="button"
        className={className}
        aria-label={pipName(pips, i)}
        title={disabled || (available ? 'Use' : 'Restore')}
        aria-disabled={disabled ? 'true' : undefined}
        onClick={() => !disabled && onTap(pips, i)}
      >
        <PipIcon kind={pips.kind} />
      </button>
    );
  };

  return (
    <span className={`spell-pips spell-pips__${pips.kind}`}>
      {Array.from({ length: pips.total }, pip)}
      {!onTap && (
        <span className="visually-hidden">
          {pips.total - pips.used} of {pips.total} available
        </span>
      )}
    </span>
  );
}
