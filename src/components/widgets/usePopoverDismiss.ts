import type { RefObject } from 'react';
import useWindowEvent from './useWindowEvent';

/**
 * While a popover is shown, Escape closes it and returns focus to its button,
 * and a press outside its wrapper closes it.
 */
export default function usePopoverDismiss(
  shown: boolean,
  wrapperRef: RefObject<HTMLElement | null>,
  close: (returnFocus: boolean) => void,
) {
  useWindowEvent(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) close(true);
    },
    shown,
  );
  useWindowEvent(
    'pointerdown',
    (e) => {
      if (!wrapperRef.current?.contains(e.target as Node)) close(false);
    },
    shown,
  );
}
