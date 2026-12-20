import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import Sheet from '../../../widgets/Sheet';
import { forMouse } from './forMouse';
import useMediaQuery, { PHONE_QUERY } from '../../../widgets/useMediaQuery';

// PROTOTYPE (#216): one pop-up can open over another; only the top one closes.
const stack: string[] = [];

const WIDTH = 360;
const GAP = 4;

/**
 * Below its button, or above it if there is more room there, kept on the
 * screen. Its CSS caps its height at the room on its side (--room), so text
 * looked up after it opens scrolls rather than run off the screen.
 */
function placement(anchor: HTMLElement | null, height: number): CSSProperties {
  if (!anchor) return {};
  const box = anchor.getBoundingClientRect();
  const width = Math.min(WIDTH, window.innerWidth - 2 * GAP);
  const left = Math.max(GAP, Math.min(box.left, window.innerWidth - width - GAP));
  const below = window.innerHeight - box.bottom - 2 * GAP;
  const above = box.top - 2 * GAP;
  if (height <= below || below >= above) {
    return { top: box.bottom + GAP, left, width, '--room': `${below}px` } as CSSProperties;
  }
  const room = { '--room': `${above}px` };
  return { bottom: window.innerHeight - box.top + GAP, left, width, ...room } as CSSProperties;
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
    stack.push(id);
    return () => {
      stack.splice(stack.indexOf(id), 1);
    };
  }, [id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && stack.at(-1) === id) {
        e.preventDefault();
        close(true);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (stack.at(-1) !== id) return;
      if (!ref.current?.contains(target) && !anchorRef.current?.contains(target)) close(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [anchorRef, id]);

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
        onPointerEnter={forMouse(() => onPointerEnter?.())}
        onPointerLeave={forMouse(() => onPointerLeave?.())}
      >
        <h3 id={headingId} className="spell-popover--title">
          {title}
        </h3>
        {children}
        {/* Last, so the form keeps the focus as the pop-up opens. */}
        {!preview && (
          <button
            type="button"
            className="proto-close"
            aria-label="Close"
            title="Close"
            onClick={() => {
              onClose();
              anchorRef.current?.focus();
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </Sheet>,
    document.body,
  );
}
