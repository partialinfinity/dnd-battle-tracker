import { useLayoutEffect, useRef, useState } from 'react';
import { Gamepad2, Pencil } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import usePopoverDismiss from '../widgets/usePopoverDismiss';
import { MAX_DISPLAY_NAME_LENGTH } from '../../sharing/playerIdentity';

/** How a Player's own display name reads to them. */
export const shownName = (displayName: string) => displayName.trim() || 'Unnamed Player';

/**
 * The Player's display name in their toolbar. It opens a popover to rename
 * them, and only when pressed: a new name goes to the Dungeon Master in the
 * next hello.
 */
export default function NamePill({
  displayName,
  onRename,
}: {
  displayName: string;
  onRename: (displayName: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(displayName);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };
  usePopoverDismiss(open, wrapperRef, close);

  useLayoutEffect(() => {
    if (open) inputRef.current?.select();
  }, [open]);

  const toggle = () => {
    setDraft(displayName);
    setOpen((was) => !was);
  };

  return (
    <div className="name-pill" ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className="name-pill--button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${shownName(displayName)}: change your name`}
        title="Change your name"
        onClick={toggle}
      >
        <Gamepad2 {...iconProps} size={16} />
        <span className="name-pill--name">{shownName(displayName)}</span>
        <Pencil {...iconProps} size={14} />
      </button>
      {open && (
        <div className="share-popover name-pill--popover" role="dialog" aria-label="Your name">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRename(draft);
              close(true);
            }}
          >
            <label className="join-dialog--label" htmlFor="name-pill-name">
              Your name (optional): it helps the Dungeon Master pick you when they hand out
              Creatures
            </label>
            <div className="name-pill--row">
              <input
                id="name-pill-name"
                ref={inputRef}
                className="input join-dialog--input"
                autoComplete="nickname"
                maxLength={MAX_DISPLAY_NAME_LENGTH}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <button type="submit" className="share-button share-button__outline">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
