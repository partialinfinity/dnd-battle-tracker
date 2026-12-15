/** A key as a keycap shows it, and its name where the cap is only a symbol. */
export type KeyCap = { cap: string; name?: string };

/** The same test is-hotkey uses to decide what `mod` means. */
export const isMac = () => /Mac|iPod|iPhone|iPad/.test(window.navigator.platform);

const shared: Record<string, KeyCap> = {
  up: { cap: '↑', name: 'Up arrow' },
  down: { cap: '↓', name: 'Down arrow' },
  enter: { cap: 'Enter' },
  esc: { cap: 'Esc' },
};

const macKeys: Record<string, KeyCap> = {
  mod: { cap: '⌘', name: 'Command' },
  shift: { cap: '⇧', name: 'Shift' },
  alt: { cap: '⌥', name: 'Option' },
  // The Mac's Delete key sends Backspace; forward delete is Fn+Delete.
  backspace: { cap: 'Delete' },
  delete: { cap: 'Delete' },
};

const otherKeys: Record<string, KeyCap> = {
  mod: { cap: 'Ctrl' },
  shift: { cap: 'Shift' },
  alt: { cap: 'Alt' },
  backspace: { cap: 'Backspace' },
  delete: { cap: 'Delete' },
};

/** A hotkey such as `mod+shift+.` as this computer's keycaps. */
export function keyCaps(hotkey: string, mac = isMac()): KeyCap[] {
  const names = mac ? macKeys : otherKeys;
  return hotkey
    .split('+')
    .map((key) => names[key] ?? shared[key] ?? { cap: key.length === 1 ? key.toUpperCase() : key });
}
