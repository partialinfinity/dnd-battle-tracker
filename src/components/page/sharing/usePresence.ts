import { useState } from 'react';
import useTimeout from '../../widgets/useTimeout';

/** How long a toolbar popover takes to leave. */
export const POPOVER_EXIT = 150;

/**
 * Keeps something on the page for `exitMs` after it is hidden, so it can play
 * its exit animation. Returns [mounted, leaving].
 */
export default function usePresence(shown: boolean, exitMs: number): [boolean, boolean] {
  const [mounted, setMounted] = useState(shown);

  if (shown && !mounted) setMounted(true);

  useTimeout(() => setMounted(false), !shown && mounted ? exitMs : null);

  return [shown || mounted, !shown && mounted];
}
