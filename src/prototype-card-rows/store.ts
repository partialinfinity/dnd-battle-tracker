// PROTOTYPE (#216), throwaway: which variant of the card rows is showing.
import { useSyncExternalStore } from 'react';

export const VARIANTS = {
  A: 'Pencils, and a named button per missing row',
  B: 'Toolbar button, one panel with tabs',
  C: 'Pencils, and an Add menu that describes each row',
} as const;
export type Variant = keyof typeof VARIANTS;

// PROTOTYPE (#217): ?variant= now picks the Reaction; the card rows stay on #216's B.
export const REACTIONS = { A: 'Header chip', B: 'Row with a pip', C: 'Toolbar toggle' } as const;
export type Reaction = keyof typeof REACTIONS;
const REACTION_KEYS = Object.keys(REACTIONS) as Reaction[];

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
  const variant = 'B' as Variant;
  const reaction = REACTION_KEYS.find((key) => key === params.get('variant')) ?? 'A';
  const shield = params.get('shield') !== 'no';
  const restores = params.get('previous') !== 'leave';
  const controller = params.get('card') === 'controller';
  const step = (by: number) =>
    setParam(
      'variant',
      REACTION_KEYS[
        (REACTION_KEYS.indexOf(reaction) + by + REACTION_KEYS.length) % REACTION_KEYS.length
      ],
    );
  return { variant, reaction, shield, restores, controller, step, label: NAME };
}
