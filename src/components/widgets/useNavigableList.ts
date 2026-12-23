import {
  useState,
  useEffect,
  useEffectEvent,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';

const END = 35;
const HOME = 36;
const UP = 38;
const DOWN = 40;

/** Where a key moves to in a list of `count` items, wrapping at its ends: null if it doesn't. */
function destination(e: KeyboardEvent, from: number | null, count: number): number | null {
  if (e.keyCode === HOME) return 0;
  if (e.keyCode === END) return count - 1;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  if (e.keyCode === DOWN) return from === null || from + 1 === count ? 0 : from + 1;
  if (e.keyCode === UP) return from === null || from === 0 ? count - 1 : from - 1;
  return null;
}

/**
 * Moves through a list with Up, Down, Home and End, pressed anywhere in
 * `parentRef`. Returns [the current item's index or null, set it]. An empty
 * list has nowhere to go.
 */
export default function useNavigableList({
  count,
  parentRef,
  onNavigate,
}: {
  count: number;
  parentRef: RefObject<HTMLElement | null>;
  onNavigate?: () => void;
}): [number | null, Dispatch<SetStateAction<number | null>>] {
  const [current, setCurrent] = useState<number | null>(null);

  const navigate = useEffectEvent((e: KeyboardEvent) => {
    if (count === 0) return;
    const next = destination(e, current, count);
    if (next === null) return;
    e.preventDefault();
    setCurrent(next);
    onNavigate?.();
  });

  useEffect(() => {
    const parent = parentRef.current;
    if (!parent) return undefined;
    const onKeyDown = (e: KeyboardEvent) => navigate(e);
    parent.addEventListener('keydown', onKeyDown);
    return () => parent.removeEventListener('keydown', onKeyDown);
  }, [parentRef]);

  return [current, setCurrent];
}
