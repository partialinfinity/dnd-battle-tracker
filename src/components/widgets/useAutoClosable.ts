import { useEffect, useEffectEvent, type RefObject } from 'react';

/**
 * Closes a menu that opens under its control: when a click or Tab lands
 * outside the wrapper around both (`onLeave`), and on Escape inside it
 * (`onEscape`), unless an alert dialog has the Escape.
 */
export default function useAutoClosable({
  closable = true,
  wrapperRef,
  onLeave,
  onEscape,
}: {
  closable?: boolean;
  wrapperRef: RefObject<HTMLElement | null>;
  onLeave: () => void;
  onEscape: (e: KeyboardEvent) => void;
}) {
  const leave = useEffectEvent(onLeave);
  const escape = useEffectEvent(onEscape);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!closable || !wrapper) return undefined;

    const listening = new AbortController();
    const { signal } = listening;
    const isOutside = (e: Event) => !wrapper.contains(e.target as Node);

    document.addEventListener('click', (e) => isOutside(e) && leave(), { signal });
    // On keyup, Tab has already moved focus: its target is where it went.
    document.addEventListener('keyup', (e) => e.keyCode === 9 && isOutside(e) && leave(), {
      signal,
    });
    wrapper.addEventListener(
      'keydown',
      (e) => {
        const target = e.target as HTMLElement | null;
        if (e.keyCode === 27 && !target?.id?.includes('alertdialog')) escape(e);
      },
      { signal },
    );
    return () => listening.abort();
  }, [closable, wrapperRef]);
}
