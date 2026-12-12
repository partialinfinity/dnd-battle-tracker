import {
  useState,
  useEffect,
  useEffectEvent,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';

/** An item of a list that manages focus: it has a ref to the element to focus. */
type FocusableItem = { ref?: RefObject<HTMLElement | null> };

function isModified(e: KeyboardEvent) {
  return e.altKey || e.ctrlKey || e.metaKey || e.shiftKey;
}

function isHotkeyForward(e: KeyboardEvent, horizontal: boolean) {
  if (isModified(e)) return false;
  const code = horizontal ? 39 : 40;
  return e.keyCode === code;
}

function isHotkeyBackward(e: KeyboardEvent, horizontal: boolean) {
  if (isModified(e)) return false;
  const code = horizontal ? 37 : 38;
  return e.keyCode === code;
}

function isHotkeyHome(e: KeyboardEvent) {
  return e.keyCode === 36;
}

function isHotkeyEnd(e: KeyboardEvent) {
  return e.keyCode === 35;
}

export default function useNavigableList({
  items,
  parentRef,
  horizontal = false,
  autoManageFocus = false,
  onNavigate = () => {},
}: {
  /** With autoManageFocus, each item is a FocusableItem. */
  items: readonly object[];
  parentRef: RefObject<HTMLElement | null>;
  horizontal?: boolean;
  autoManageFocus?: boolean;
  onNavigate?: () => void;
}): [number | null, Dispatch<SetStateAction<number | null>>] {
  const [focusedItem, setFocusedItem] = useState<number | null>(null);

  useEffect(() => {
    const getNextItemForward = (prev: number | null) => {
      if (prev === null) return 0;
      const next = prev + 1;
      if (next === items.length) return 0;
      return next;
    };

    const getNextItemBackward = (prev: number | null) => {
      // From no item, -1 + 1 wraps as JavaScript always made it.
      const next = (prev as number) - 1;
      if (next === -1) return items.length - 1;
      return next;
    };

    const hotKeyHandler = (e: KeyboardEvent) => {
      if (isHotkeyHome(e)) {
        e.preventDefault();
        setFocusedItem(0);
        onNavigate();
      }
      if (isHotkeyEnd(e)) {
        e.preventDefault();
        setFocusedItem(items.length - 1);
        onNavigate();
      }
      if (isHotkeyForward(e, horizontal)) {
        e.preventDefault();
        setFocusedItem(getNextItemForward);
        onNavigate();
      }
      if (isHotkeyBackward(e, horizontal)) {
        e.preventDefault();
        setFocusedItem(getNextItemBackward);
        onNavigate();
      }
    };

    if (parentRef.current) {
      const parent = parentRef.current;
      parent.addEventListener('keydown', hotKeyHandler);
      return () => parent.removeEventListener('keydown', hotKeyHandler);
    }
    return undefined;
  }, [items, onNavigate, horizontal, parentRef]);

  const focusItem = (i: number | null) => {
    if (i !== null) (items[i] as FocusableItem).ref?.current?.focus();
  };

  const autoFocus = useEffectEvent((i: number | null) => {
    if (autoManageFocus) focusItem(i);
  });

  useEffect(() => {
    autoFocus(focusedItem);
  }, [focusedItem]);

  return [focusedItem, setFocusedItem];
}
