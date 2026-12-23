import { useLayoutEffect, useRef, useState } from 'react';

/** What the card last reported of its spells: Undo, when it can be undone; focus, to take the focus. */
export type SpellLineText = { text: string; undo?: () => void; focus?: boolean };

/** The card's line, which goes when the turn moves: `turn` changes when it does. */
export function useSpellLine(turn: string | undefined) {
  const [line, setLine] = useState<SpellLineText | null>(null);
  const [lineTurn, setLineTurn] = useState(turn);
  if (lineTurn !== turn) {
    setLineTurn(turn);
    setLine(null);
  }
  return [line, setLine] as const;
}

/**
 * What was last spent, removed or rolled, with its Undo. When what had focus
 * went with the change, Undo takes the focus, or else the line does.
 */
export default function SpellLine({
  line,
  disabled = false,
  onUndone,
}: {
  line: SpellLineText;
  /** Greyed out, with why. */
  disabled?: string | false;
  onUndone: () => void;
}) {
  const lineRef = useRef<HTMLParagraphElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (line.focus) (undoRef.current ?? lineRef.current)?.focus();
  }, [line]);

  return (
    <p
      ref={lineRef}
      className="spell-line"
      role="status"
      aria-label="Last spell change"
      tabIndex={line.undo ? undefined : -1}
    >
      <span>{line.text}</span>
      {line.undo && (
        <button
          ref={undoRef}
          type="button"
          className="spell-line--undo"
          aria-disabled={disabled ? 'true' : undefined}
          title={disabled || undefined}
          onClick={() => {
            if (disabled) return;
            line.undo?.();
            onUndone();
          }}
        >
          Undo
        </button>
      )}
    </p>
  );
}
