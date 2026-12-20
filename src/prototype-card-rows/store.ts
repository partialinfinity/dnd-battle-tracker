// PROTOTYPE (#216), throwaway: which variant of the card rows is showing.
import { useSyncExternalStore } from 'react';

export const VARIANTS = {
  A: 'Pencils, and a named button per missing row',
  B: 'Toolbar button, one panel with tabs',
  C: 'Pencils, and an Add menu that describes each row',
} as const;
export type Variant = keyof typeof VARIANTS;
const KEYS = Object.keys(VARIANTS) as Variant[];

export const NAME = 'Spells & Abilities';
/** The toolbar button asks its Creature's rows to open the panel. */
export const OPEN_EVENT = 'proto-open-abilities';

const listeners = new Set<() => void>();
const read = () => window.location.search;

export function setParam(name: string, value: string) {
  const url = new URL(window.location.href);
  url.searchParams.set(name, value);
  window.history.replaceState(null, '', url);
  listeners.forEach((listener) => listener());
}

export function usePrototype() {
  const search = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, read);
  const params = new URLSearchParams(search);
  const variant = KEYS.find((key) => key === params.get('variant')) ?? 'B';
  const controller = params.get('card') === 'controller';
  const step = (by: number) =>
    setParam('variant', KEYS[(KEYS.indexOf(variant) + by + KEYS.length) % KEYS.length]);
  return { variant, controller, step, label: NAME };
}
