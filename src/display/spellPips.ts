import { maxSpellSlots } from '../domain/spellcasting';
import type { Creature, SpellLevel } from '../domain/types';

/** A row of pips on the card: one spell-slot level, or one per-day spell. */
export type PipGroup = {
  kind: 'slot' | 'spell';
  /** The spell level ("1st"), or the spell's key. */
  key: string;
  label: string;
  total: number;
  used: number;
};

type Spellcasting = Partial<Pick<Creature, 'totalSpellSlots' | 'usedSpellSlots' | 'spells'>>;

// A battle saved with uses but no total shows that many, all spent.
function group(kind: PipGroup['kind'], key: string, label: string, total = 0, used = 0) {
  const shown = total || used;
  if (shown === 0) return null;
  return { kind, key, label, total: shown, used: Math.min(used, shown) };
}

/** The card's pips: slots by level, then per-day spells. */
export function spellPipGroups({
  totalSpellSlots,
  usedSpellSlots,
  spells = {},
}: Spellcasting): PipGroup[] {
  const levels = Object.keys(maxSpellSlots) as SpellLevel[];
  const slots = levels.map((level) =>
    group('slot', level, level, totalSpellSlots?.[level], usedSpellSlots?.[level]),
  );
  const perDay = Object.entries(spells).map(([key, { label, total, used }]) =>
    group('spell', key, label, total, used),
  );
  return [...slots, ...perDay].filter((pip): pip is PipGroup => pip !== null);
}

/** Pips fill from the left: the first (total − used) are available. */
export function isAvailable({ total, used }: PipGroup, index: number) {
  return index < total - used;
}

export function pipName(pips: PipGroup, index: number) {
  const place = `${index + 1} of ${pips.total}`;
  const state = isAvailable(pips, index) ? 'available' : 'spent';
  const what = pips.kind === 'slot' ? `${pips.label}-level slot` : `${pips.label} use`;
  return `${what} ${place}, ${state}`;
}
