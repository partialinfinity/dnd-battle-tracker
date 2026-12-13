// Sealing and opening a message takes a moment, and WebCrypto doesn't promise
// to finish in the order it started. Both clients put their messages through
// one of these, so they go out, and are shown, in the order they came.

/** Runs a step once every step given before it has finished. */
export type InOrder = (step: () => Promise<void>) => Promise<void>;

/** A queue that runs each step after the last. A step that fails is dropped, not the ones after it. */
export function inOrder(): InOrder {
  let last: Promise<void> = Promise.resolve();
  return (step) => {
    last = last.then(step).catch(() => {});
    return last;
  };
}
