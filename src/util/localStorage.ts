const key = 'battle';

export function getLocalState() {
  return window.localStorage.getItem(key);
}

export function setLocalState(value: string) {
  return window.localStorage.setItem(key, value);
}
