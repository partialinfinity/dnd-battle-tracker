import { useEffect, useEffectEvent, type RefObject } from 'react';

/**
 * While a popover is shown, Escape closes it and returns focus to its button,
 * and a press outside its wrapper closes it.
 */
export default function usePopoverDismiss(
  shown: boolean,
  wrapperRef: RefObject<HTMLElement | null>,
  close: (returnFocus: boolean) => void,
) {
  const onClose = useEffectEvent(close);
  useEffect(() => {
    if (!shown) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose(true);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) onClose(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [shown, wrapperRef]);
}
