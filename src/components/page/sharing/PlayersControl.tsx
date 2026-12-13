// The toolbar's Players button, beside Share, and its panel (a bottom sheet on
// a phone): the Players the Dungeon Master has heard from since this page
// loaded. A display name is only ever shown as plain text.

import { useLayoutEffect, useRef, useState } from 'react';
import { Users, X } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import Sheet from '../../widgets/Sheet';
import usePopoverDismiss from '../../widgets/usePopoverDismiss';
import usePresence from './usePresence';
import { playerLabels } from '../../../sharing/roster';
import type { Roster } from '../../../sharing/roster';

const POPOVER_EXIT = 150;

export default function PlayersControl({ roster }: { roster: Roster }) {
  const [open, setOpen] = useState(false);
  const [mounted, leaving] = usePresence(open, POPOVER_EXIT);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const labels = playerLabels(roster);
  const name = `Players ${roster.length}`;

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };
  usePopoverDismiss(open, wrapperRef, close);

  useLayoutEffect(() => {
    if (open) panelRef.current?.querySelector('button')?.focus();
  }, [open]);

  return (
    <div className="share players" ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className="share--button players--button"
        aria-label={name}
        title={name}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={mounted ? 'players-popover' : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        <Users {...iconProps} />
        <span className="players--word">Players</span>
        <span className="players--count">{roster.length}</span>
      </button>
      {mounted && (
        <Sheet
          id="players-popover"
          labelledBy="players-popover-heading"
          className="share-popover players-popover"
          leaving={leaving}
          onDismiss={() => close(false)}
          sheetRef={panelRef}
        >
          <button
            type="button"
            className="share-popover--close"
            onClick={() => close(true)}
            aria-label="Close Players"
            title="Close Players"
          >
            <X {...iconProps} />
          </button>
          <h2 className="share-popover--heading" id="players-popover-heading">
            Players
          </h2>
          {roster.length === 0 ? (
            <p className="share-popover--text">
              No Players have joined yet. Send them the share link.
            </p>
          ) : (
            <>
              <h3 className="players--section" id="players-also-joined">
                Also joined
              </h3>
              <ul className="players--list" aria-labelledby="players-also-joined">
                {roster.map(({ playerId }) => (
                  <li key={playerId} className="players--player">
                    {labels.get(playerId)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
