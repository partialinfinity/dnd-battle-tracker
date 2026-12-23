import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { forMouse } from './forMouse';

/** How long the mouse rests on a spell before its details preview, and leaves before they go. */
const PREVIEW_DELAY = 400;
const PREVIEW_LINGER = 200;

export type DetailsButtonProps = {
  'aria-haspopup': 'dialog';
  'aria-expanded': boolean;
  onClick: (e: MouseEvent<HTMLElement>) => void;
  onPointerEnter: (e: PointerEvent<HTMLElement>) => void;
  onPointerLeave: (e: PointerEvent<HTMLElement>) => void;
};

/**
 * Which spell's details are open: by its button, or as a preview while the
 * mouse rests on it, which takes no focus. Spread `detailsButton(spellId)` on
 * each spell's button, and tell it when the mouse is over the pop-up.
 */
export default function useSpellPreview() {
  const [open, setOpen] = useState<{ spellId: number; preview: boolean } | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined);
  const previewing = !!open?.preview;

  useEffect(() => () => clearTimeout(hover.current), []);

  // Focus lost with a pop-up's form goes back to its button, while it is there.
  const wasPreview = useRef(false);
  useEffect(() => {
    const preview = wasPreview.current;
    wasPreview.current = previewing;
    if (open || preview || document.activeElement !== document.body) return;
    if (anchorRef.current?.isConnected) anchorRef.current.focus();
  }, [open, previewing]);

  const openFrom = (target: HTMLElement, spellId: number, preview: boolean) => {
    anchorRef.current = target;
    setOpen({ spellId, preview });
  };
  const close = () => setOpen(null);

  const hoverOn = (target: HTMLElement, spellId: number) => {
    clearTimeout(hover.current);
    if (open && !previewing) return;
    hover.current = setTimeout(
      () => openFrom(target, spellId, true),
      // From one preview to the next there is no wait.
      open ? 0 : PREVIEW_DELAY,
    );
  };
  const hoverOff = () => {
    clearTimeout(hover.current);
    if (previewing) hover.current = setTimeout(close, PREVIEW_LINGER);
  };

  const detailsButton = (spellId: number): DetailsButtonProps => ({
    'aria-haspopup': 'dialog',
    'aria-expanded': open?.spellId === spellId,
    onClick: (e) => {
      clearTimeout(hover.current);
      openFrom(e.currentTarget, spellId, false);
    },
    onPointerEnter: (e) => forMouse(() => hoverOn(e.currentTarget, spellId))(e),
    onPointerLeave: (e) => forMouse(hoverOff)(e),
  });

  return {
    openSpellId: open?.spellId ?? null,
    previewing,
    close,
    anchorRef,
    detailsButton,
    /** The mouse is over the pop-up: a preview stays. */
    keepPreview: () => {
      if (previewing) clearTimeout(hover.current);
    },
    /** The mouse left the pop-up: a preview goes, after a moment. */
    leavePreview: hoverOff,
  };
}
