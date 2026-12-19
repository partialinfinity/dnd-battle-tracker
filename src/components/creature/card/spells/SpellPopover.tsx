import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import Sheet from '../../../widgets/Sheet';
import useMediaQuery, { PHONE_QUERY } from '../../../widgets/useMediaQuery';

const WIDTH = 360;
const GAP = 4;

/** As tall as it may grow, as text looked up after it opens fills it: 32rem. */
const MAX_HEIGHT = 512;

/**
 * Below its button, or above it if there is more room there, kept on the
 * screen: it scrolls rather than grow past the room on its side.
 */
function placement(anchor: HTMLElement | null, height: number): CSSProperties {
  if (!anchor) return {};
  const box = anchor.getBoundingClientRect();
  const width = Math.min(WIDTH, window.innerWidth - 2 * GAP);
  const left = Math.max(GAP, Math.min(box.left, window.innerWidth - width - GAP));
  const below = window.innerHeight - box.bottom - 2 * GAP;
  const above = box.top - 2 * GAP;
  if (height <= below || below >= above) {
    return { top: box.bottom + GAP, left, width, maxHeight: Math.min(below, MAX_HEIGHT) };
  }
  const maxHeight = Math.min(above, MAX_HEIGHT);
  return { bottom: window.innerHeight - box.top + GAP, left, width, maxHeight };
}

/**
 * A spell row's pop-up: below its button, or a bottom sheet on a phone. It
 * takes focus as it opens, unless it is a preview of what the mouse rests on.
 * Escape, or a press outside it and its button, closes it; Escape returns
 * focus to the button.
 */
export default function SpellPopover({
  title,
  anchorRef,
  onClose,
  preview = false,
  onPointerEnter,
  onPointerLeave,
  children,
}: {
  title: string;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  preview?: boolean;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  children: ReactNode;
}) {
  const headingId = useId();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const phone = useMediaQuery(PHONE_QUERY);
  const [style, setStyle] = useState<CSSProperties>({});

  const close = useEffectEvent((returnFocus: boolean) => {
    onClose();
    if (returnFocus) anchorRef.current?.focus();
  });

  useLayoutEffect(() => {
    if (!phone) setStyle(placement(anchorRef.current, ref.current?.offsetHeight ?? 0));
    if (preview) return;
    const first = ref.current?.querySelector<HTMLElement>(
      'input:not([tabindex="-1"]), select:not([tabindex="-1"]), button:not([tabindex="-1"])',
    );
    first?.focus();
  }, [phone, anchorRef, preview]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) close(true);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!ref.current?.contains(target) && !anchorRef.current?.contains(target)) close(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [anchorRef]);

  return createPortal(
    <Sheet
      id={id}
      className="spell-popover"
      labelledBy={headingId}
      leaving={false}
      onDismiss={onClose}
      sheetRef={ref}
      style={phone ? undefined : style}
    >
      <div
        className="spell-popover--body"
        onPointerEnter={(e) => e.pointerType === 'mouse' && onPointerEnter?.()}
        onPointerLeave={(e) => e.pointerType === 'mouse' && onPointerLeave?.()}
      >
        <h3 id={headingId} className="spell-popover--title">
          {title}
        </h3>
        {children}
      </div>
    </Sheet>,
    document.body,
  );
}
