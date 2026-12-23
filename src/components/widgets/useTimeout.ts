import { useEffect, useEffectEvent } from 'react';

/**
 * Calls `onElapsed` once, `delay` ms after the delay is set: null stops the
 * clock, and so does unmounting. A new `restartOn` starts it again, as when a
 * new message takes the place of one about to go.
 */
export default function useTimeout(
  onElapsed: () => void,
  delay: number | null,
  restartOn?: unknown,
) {
  const elapsed = useEffectEvent(onElapsed);
  useEffect(() => {
    if (delay === null) return undefined;
    const timer = window.setTimeout(() => elapsed(), delay);
    return () => window.clearTimeout(timer);
  }, [delay, restartOn]);
}
