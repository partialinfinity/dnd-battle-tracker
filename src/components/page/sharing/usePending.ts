import { useCallback, useEffect, useRef, useState } from 'react';

/** How long an action may take before its spinner shows. */
export const SPINNER_DELAY = 300;

/**
 * Runs an action and says whether it is still running after SPINNER_DELAY, so
 * a quick action never flashes a spinner. Returns [showSpinner, run].
 */
export default function usePending(): [boolean, (action: () => unknown) => Promise<void>] {
  const [spinning, setSpinning] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  const run = useCallback(async (action: () => unknown) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSpinning(true), SPINNER_DELAY);
    try {
      await action();
    } finally {
      window.clearTimeout(timer.current);
      if (mounted.current) setSpinning(false);
    }
  }, []);

  return [spinning, run];
}
