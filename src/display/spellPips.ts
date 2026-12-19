import { maxSpellSlots } from '../domain/spellcasting';
import type { Creature, SpellLevel } from '../domain/types';

type Counted = { label: string; total: number; used: number };

/** A row of pips on the card: one spell-slot level, or one Limited Use, by its id. */
export type PipGroup =
  (Counted & { kind: 'slot'; key: SpellLevel }) | (Counted & { kind: 'limitedUse'; key: number });

type Spellcasting = Partial<
  Pick<Creature, 'totalSpellSlots' | 'usedSpellSlots' | 'spellsAndAbilities'>
>;

// A battle saved with used slots but no total shows that many, all spent.
function slotGroup(level: SpellLevel, total = 0, used = 0): PipGroup | null {
  const shown = total || used;
  if (shown === 0) return null;
  return { kind: 'slot', key: level, label: level, total: shown, used: Math.min(used, shown) };
}

/** The card's pips: slots by level, then Limited Uses. */
export function spellPipGroups({
  totalSpellSlots,
  usedSpellSlots,
  spellsAndAbilities = [],
}: Spellcasting): PipGroup[] {
  const levels = Object.keys(maxSpellSlots) as SpellLevel[];
  const slots = levels.map((level) =>
    slotGroup(level, totalSpellSlots?.[level], usedSpellSlots?.[level]),
  );
  const limited = spellsAndAbilities.flatMap((entry): PipGroup[] =>
    entry.usedAs === 'limitedUse'
      ? [
          {
            kind: 'limitedUse',
            key: entry.id,
            label: entry.name,
            total: entry.total,
            used: Math.min(entry.used, entry.total),
          },
        ]
      : [],
  );
  return [...slots.filter((pip): pip is PipGroup => pip !== null), ...limited];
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
