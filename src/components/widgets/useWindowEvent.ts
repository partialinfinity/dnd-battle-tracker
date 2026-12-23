import { useEffect, useEffectEvent } from 'react';

/**
 * Listens on the window while `enabled`. It subscribes once, however often the
 * component renders, and always calls the latest handler, so a handler may
 * read any props and state.
 */
export default function useWindowEvent<Type extends keyof WindowEventMap>(
  type: Type,
  handler: (event: WindowEventMap[Type]) => void,
  enabled = true,
) {
  const onEvent = useEffectEvent(handler);
  useEffect(() => {
    if (!enabled) return undefined;
    const listener = (event: WindowEventMap[Type]) => onEvent(event);
    window.addEventListener(type, listener);
    return () => window.removeEventListener(type, listener);
  }, [type, enabled]);
}
