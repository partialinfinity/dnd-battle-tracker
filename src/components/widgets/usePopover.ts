import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import usePopoverDismiss from './usePopoverDismiss';

/**
 * A button and its popover, whose open state the caller keeps. Put `wrapperRef`
 * around both and `buttonRef` on the button. Escape closes the popover and
 * returns focus to the button; so does `close(true)`. A press outside the
 * wrapper closes it and leaves focus where it went.
 */
export function useControlledPopover<Wrapper extends HTMLElement>(
  open: boolean,
  onClose: () => void,
) {
  const wrapperRef = useRef<Wrapper>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = (returnFocus: boolean) => {
    onClose();
    if (returnFocus) buttonRef.current?.focus();
  };
  usePopoverDismiss(open, wrapperRef, close);
  return { close, wrapperRef, buttonRef };
}

/** The same, keeping the open state itself. */
export default function usePopover<Wrapper extends HTMLElement>({
  onOpened,
  onClosed,
}: {
  /** Once the popover is on the page, before it is painted: puts focus in it. */
  onOpened?: () => void;
  onClosed?: () => void;
} = {}) {
  const [open, setOpen] = useState(false);
  const { close, wrapperRef, buttonRef } = useControlledPopover<Wrapper>(open, () => {
    setOpen(false);
    onClosed?.();
  });
  const toggle = () => (open ? close(false) : setOpen(true));

  const opened = useEffectEvent(() => onOpened?.());
  useLayoutEffect(() => {
    if (open) opened();
  }, [open]);

  return { open, toggle, close, wrapperRef, buttonRef };
}
