import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import usePopoverDismiss from './usePopoverDismiss';

/**
 * A button and the popover it opens. Put `wrapperRef` around both and
 * `buttonRef` on the button. Escape closes the popover and returns focus to
 * the button; so does `close(true)`. A press outside the wrapper closes it and
 * leaves focus where it went.
 */
export default function usePopover<Wrapper extends HTMLElement>({
  onOpened,
  onClosed,
}: {
  /** Once the popover is on the page, before it is painted: puts focus in it. */
  onOpened?: () => void;
  onClosed?: () => void;
} = {}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<Wrapper>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    onClosed?.();
    if (returnFocus) buttonRef.current?.focus();
  };
  const toggle = () => (open ? close(false) : setOpen(true));

  usePopoverDismiss(open, wrapperRef, close);

  const opened = useEffectEvent(() => onOpened?.());
  useLayoutEffect(() => {
    if (open) opened();
  }, [open]);

  return { open, toggle, close, wrapperRef, buttonRef };
}
