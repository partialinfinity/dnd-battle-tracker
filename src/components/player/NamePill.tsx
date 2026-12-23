import { useRef, useState } from 'react';
import { Gamepad2, Pencil } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import Sheet from '../widgets/Sheet';
import usePopover from '../widgets/usePopover';
import DisplayNameField from './DisplayNameField';
import { displayNameLabel } from '../../sharing/roster';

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
  const [draft, setDraft] = useState(displayName);
  const inputRef = useRef<HTMLInputElement>(null);
  const { open, toggle, close, wrapperRef, buttonRef } = usePopover<HTMLDivElement>({
    onOpened: () => inputRef.current?.select(),
  });

  return (
    <div className="name-pill" ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className="name-pill--button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${displayNameLabel(displayName)}: change your name`}
        title="Change your name"
        onClick={() => {
          setDraft(displayName);
          toggle();
        }}
      >
        <Gamepad2 {...iconProps} size={16} />
        <span className="name-pill--name">{displayNameLabel(displayName)}</span>
        <Pencil {...iconProps} size={14} />
      </button>
      {open && (
        // A popover, or on a phone a bottom sheet: anchored under the pill, it
        // would hang off the left edge of a phone's screen.
        <Sheet
          id="name-pill-popover"
          labelledBy="name-pill-heading"
          className="share-popover name-pill--popover"
          leaving={false}
          onDismiss={() => close(false)}
        >
          <h2 id="name-pill-heading" className="visually-hidden">
            Your name
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRename(draft);
              close(true);
            }}
          >
            <DisplayNameField
              id="name-pill-name"
              inputRef={inputRef}
              value={draft}
              onChange={setDraft}
            >
              <button type="submit" className="share-button share-button__outline">
                Save
              </button>
            </DisplayNameField>
          </form>
        </Sheet>
      )}
    </div>
  );
}
