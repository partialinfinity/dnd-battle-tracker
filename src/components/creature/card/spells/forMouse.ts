import type { PointerEvent } from 'react';

/** A pointer handler that runs for a mouse only: a hover preview means nothing to a finger. */
export const forMouse =
  (handler: () => void) =>
  ({ pointerType }: PointerEvent) => {
    if (pointerType === 'mouse') handler();
  };
