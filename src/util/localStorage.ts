const key = 'battle';

// The Set-aside Battle: the autosave that failed its check or crashed the app,
// kept so the Dungeon Master can download it. Only ever one, the latest.
const setAsideKey = 'battle:set-aside';

export function getLocalState() {
  return window.localStorage.getItem(key);
}

export function setLocalState(value: string) {
  return window.localStorage.setItem(key, value);
}

/** Moves the autosave to the Set-aside Battle, replacing any older one. */
export function setAsideLocalState() {
  const stored = getLocalState();
  if (stored === null) return;
  window.localStorage.setItem(setAsideKey, stored);
  window.localStorage.removeItem(key);
}

export function getSetAsideState() {
  return window.localStorage.getItem(setAsideKey);
}
