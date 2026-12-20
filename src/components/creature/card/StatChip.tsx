import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { readNumberEntry } from '../../../display/numberEntry';

/**
 * A number on the card's header (AC, Init) that is edited in place: clicking
 * the chip turns it into a small input. Enter or leaving it commits (a number
 * or dice), Escape cancels. Blocked, it says why in its tooltip.
 */
export default function StatChip({
  label,
  name,
  value,
  icon,
  onCommit,
  blockedReason,
  readOnly = false,
  min,
  id,
}: {
  label: string;
  /** The Creature's name, for the input's accessible name. */
  name: string;
  value: number | null | undefined;
  icon?: ReactNode;
  onCommit?: (value: number) => void;
  blockedReason?: string;
  readOnly?: boolean;
  min?: number;
  /** For the chip button, so other controls can send focus to it. */
  id?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const chipRef = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const shown = value ?? '—';

  useLayoutEffect(() => {
    if (!editing && refocus.current) {
      refocus.current = false;
      chipRef.current?.focus();
    }
  }, [editing]);

  if (readOnly) {
    if (value === null || value === undefined) return null;
    return (
      <span className="stat-chip stat-chip__read-only">
        {icon}
        <span className="stat-chip--label">{label}</span>{' '}
        <span className="stat-chip--value">{shown}</span>
      </span>
    );
  }

  const finish = (commit: boolean, returnFocus: boolean) => {
    if (commit) {
      const entered = readNumberEntry(text);
      if (entered !== null && (min === undefined || entered >= min)) onCommit?.(entered);
    }
    refocus.current = returnFocus;
    setEditing(false);
  };

  if (editing) {
    return (
      <span className="stat-chip stat-chip__editing">
        {icon}
        <span className="stat-chip--label" aria-hidden="true">
          {label}
        </span>
        <input
          className="stat-chip--input"
          aria-label={`${label} for ${name}`}
          // The chip was just clicked: the input takes its place and its focus.
          // eslint-disable-next-line jsx-a11y-x/no-autofocus
          autoFocus
          value={text}
          size={3}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => finish(true, false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              finish(true, true);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              finish(false, true);
            }
          }}
        />
      </span>
    );
  }

  const blocked = !!blockedReason;
  return (
    <button
      type="button"
      ref={chipRef}
      id={id}
      className="stat-chip"
      aria-label={`${label} ${value ?? 'not set'}`}
      aria-disabled={blocked || undefined}
      title={blockedReason ?? `Edit ${label}`}
      onClick={() => {
        if (blocked) return;
        setText(value === null || value === undefined ? '' : String(value));
        setEditing(true);
      }}
    >
      {icon}
      <span className="stat-chip--label">{label}</span>{' '}
      <span className="stat-chip--value">{shown}</span>
    </button>
  );
}
