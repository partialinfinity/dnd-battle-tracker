import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import Sheet from '../../../widgets/Sheet';
import { forMouse } from './forMouse';
import useMediaQuery, { PHONE_QUERY } from '../../../widgets/useMediaQuery';

/**
 * What a pop-up opened inside another tells the one under it: while it is
 * open, Escape and presses outside are its to answer, not the one under it.
 */
const Layer = createContext<{ cover: (by: number) => void } | null>(null);

const WIDTH = 360;
const WIDE = 480;
const GAP = 4;

/**
 * Below its button, or above it if there is more room there, kept on the
 * screen. Its CSS caps its height at the room on its side (--room), so text
 * looked up after it opens scrolls rather than run off the screen.
 */
function placement(anchor: HTMLElement | null, height: number, most: number): CSSProperties {
  if (!anchor) return {};
  const box = anchor.getBoundingClientRect();
  const width = Math.min(most, window.innerWidth - 2 * GAP);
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
 * A spell pop-up: below its button, or a bottom sheet on a phone. It takes
 * focus as it opens, unless it is a preview of what the mouse rests on.
 * Escape, its X, or a press outside it and its button, closes it; Escape and
 * the X return focus to the button. One opened inside it lies over it, and
 * closes first.
 */
export default function SpellPopover({
  title,
  anchorRef,
  onClose,
  preview = false,
  wide = false,
  onPointerEnter,
  onPointerLeave,
  children,
}: {
  title: string;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  preview?: boolean;
  /** Room for tabs: the Spells & Abilities dialog. */
  wide?: boolean;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  children: ReactNode;
}) {
  const headingId = useId();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const phone = useMediaQuery(PHONE_QUERY);
  const [style, setStyle] = useState<CSSProperties>({});
  const under = useContext(Layer);
  /** How many pop-ups lie over this one. */
  const covered = useRef(0);
  const [layer] = useState(() => ({
    cover: (by: number) => {
      covered.current += by;
    },
  }));

  useEffect(() => {
    if (!under) return undefined;
    under.cover(1);
    return () => under.cover(-1);
  }, [under]);

  const close = useEffectEvent((returnFocus: boolean) => {
    onClose();
    if (returnFocus) anchorRef.current?.focus();
  });

  useLayoutEffect(() => {
    if (!phone) {
      setStyle(placement(anchorRef.current, ref.current?.offsetHeight ?? 0, wide ? WIDE : WIDTH));
    }
    if (preview) return;
    // The form's first field, or else its first button: the X comes last.
    const first =
      ref.current?.querySelector<HTMLElement>(
        'input:not([tabindex="-1"]), select:not([tabindex="-1"])',
      ) ?? ref.current?.querySelector<HTMLElement>('button:not([tabindex="-1"])');
    first?.focus();
  }, [phone, anchorRef, preview, wide]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (covered.current > 0) return;
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        close(true);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (covered.current > 0) return;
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
        onPointerEnter={forMouse(() => onPointerEnter?.())}
        onPointerLeave={forMouse(() => onPointerLeave?.())}
      >
        <h3 id={headingId} className="spell-popover--title">
          {title}
        </h3>
        <Layer value={layer}>{children}</Layer>
        {/* Last, so the form takes the focus as it opens. */}
        {!preview && (
          <button
            type="button"
            className="spell-popover--close"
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
