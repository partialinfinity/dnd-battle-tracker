import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import isHotkey from 'is-hotkey';
import { Plus, X } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import { hotkeys } from '../../../hotkeys/hotkeys';
import { hotkeyHint } from '../../../hotkeys/keyCaps';
import Sheet from '../../widgets/Sheet';
import useMediaQuery, { PHONE_QUERY } from '../../widgets/useMediaQuery';
import usePresence from '../sharing/usePresence';
import CreateCreatureForm from './CreateCreatureForm';
import type { NewCreature } from '../../../state/CreatureListManager';

const SHEET_EXIT = 150;

/**
 * Where Creatures are added. In round 0 on a laptop or tablet it is the
 * create row. From round 1 the row folds into + Add Creature, which opens it
 * again in place; on a phone it is always the button, which opens a sheet.
 */
export default function AddCreature({
  round,
  createCreature,
}: {
  round: number;
  createCreature: (creature: NewCreature) => void;
}) {
  const phone = useMediaQuery(PHONE_QUERY);
  const [open, setOpen] = useState(false);
  // The row's height opens in place; its content is clipped until it has.
  const [opening, setOpening] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const folded = phone || round > 0;
  const [sheetMounted, sheetLeaving] = usePresence(phone && open, SHEET_EXIT);

  const openForm = () => {
    setOpen(true);
    setOpening(true);
  };

  const fold = () => {
    flushSync(() => setOpen(false));
    buttonRef.current?.focus();
  };

  // Folded away, the create-creature hotkey opens it.
  useEffect(() => {
    if (!folded || open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isHotkey(hotkeys.createCreature, e)) return;
      e.preventDefault();
      openForm();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [folded, open]);

  // Escape closes the phone's sheet.
  useEffect(() => {
    if (!phone || !open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) fold();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phone, open]);

  if (!folded) return <CreateCreatureForm createCreature={createCreature} />;

  const addButton = (
    <button
      type="button"
      ref={buttonRef}
      className="add-creature-button"
      {...hotkeyHint('Add Creature', hotkeys.createCreature)}
      onClick={openForm}
      aria-expanded={phone ? open : undefined}
      aria-haspopup={phone ? 'dialog' : undefined}
    >
      <Plus {...iconProps} />
      Add Creature
    </button>
  );

  if (!phone) {
    if (!open) return addButton;
    return (
      <div
        className={`add-creature-row ${opening ? 'add-creature-row__opening' : ''}`}
        onAnimationEnd={(e) => e.target === e.currentTarget && setOpening(false)}
      >
        <div className="add-creature-row--content">
          <CreateCreatureForm createCreature={createCreature} onFold={fold} focusName />
        </div>
      </div>
    );
  }

  return (
    <>
      {addButton}
      {sheetMounted && (
        <Sheet
          id="add-creature-sheet"
          className="add-creature-sheet"
          labelledBy="add-creature-sheet-heading"
          leaving={sheetLeaving}
          onDismiss={fold}
        >
          <div className="add-creature-sheet--header">
            <h2 className="add-creature-sheet--heading" id="add-creature-sheet-heading">
              Add Creature
            </h2>
            <button
              type="button"
              className="add-creature-sheet--close"
              aria-label="Close Add Creature"
              title="Close"
              onClick={fold}
            >
              <X {...iconProps} />
            </button>
          </div>
          <CreateCreatureForm createCreature={createCreature} layout="sheet" focusName />
        </Sheet>
      )}
    </>
  );
}
