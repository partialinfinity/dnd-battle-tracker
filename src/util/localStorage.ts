const key = 'battle';

// The Set-aside Battle: an autosave kept so the Dungeon Master can download
// it. Only ever one, the latest. Why it was set aside decides whether a reload
// may bring it back (ADR 0012).
const setAsideKey = 'battle:set-aside';
const setAsideReasonKey = 'battle:set-aside-reason';

/**
 * Why the Set-aside Battle was set aside: it failed its check, it crashed the
 * app, or it was shortened to fit and loaded shortened.
 */
export type SetAsideReason = 'refused' | 'crashed' | 'shortened';

export function getLocalState() {
  return window.localStorage.getItem(key);
}

export function setLocalState(value: string) {
  return window.localStorage.setItem(key, value);
}

/** Keeps this as the Set-aside Battle, replacing any older one. */
export function setAside(stored: string, reason: SetAsideReason) {
  window.localStorage.setItem(setAsideKey, stored);
  window.localStorage.setItem(setAsideReasonKey, reason);
}

/** Moves the autosave to the Set-aside Battle, replacing any older one. */
export function setAsideLocalState(reason: SetAsideReason) {
  const stored = getLocalState();
  if (stored === null) return;
  setAside(stored, reason);
  window.localStorage.removeItem(key);
}

export function getSetAsideState() {
  return window.localStorage.getItem(setAsideKey);
}

/** Why the Set-aside Battle was set aside: none for one set aside before #283. */
export function getSetAsideReason(): SetAsideReason | null {
  return window.localStorage.getItem(setAsideReasonKey) as SetAsideReason | null;
}

export function clearSetAside() {
  window.localStorage.removeItem(setAsideKey);
  window.localStorage.removeItem(setAsideReasonKey);
}
