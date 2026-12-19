// What a card's spell rows show (#166): Slots by level, Limited Uses and at
// will spells. Dots and diamonds fill from the left: the first (total − used)
// are available.

import { SPELL_LEVELS } from '../domain/spellcasting';
import type {
  AtWillSpell,
  Creature,
  LegendaryAction,
  Limit,
  LimitedUse,
  SlotSpell,
  SpellLevel,
  Uses,
} from '../domain/types';

type Counted = { label: string; total: number; used: number };

/** A row of dots or diamonds: one spell-slot level, or one Limited Use, by its id. */
export type PipGroup =
  | (Counted & { kind: 'slot'; key: SpellLevel })
  | (Counted & { kind: 'limitedUse'; key: number })
  /** Crowns for the Legendary Action pool, shields for Legendary Resistance. */
  | (Counted & { kind: 'legendaryActions' | 'legendaryResistance'; key: string });

/** A slot level's column: its dots, then the spells cast from it. */
export type SlotLevel = { pips: PipGroup & { kind: 'slot' }; spells: SlotSpell[] };

export type SpellRowsModel = {
  slotLevels: SlotLevel[];
  /** Slot spells with no level, apart from the levels: homebrew, or from an old save. */
  unlevelled: SlotSpell[];
  limited: { entry: LimitedUse; pips: PipGroup & { kind: 'limitedUse' } }[];
  atWill: AtWillSpell[];
  /** The Dungeon Master's Legendary Actions, and their pool while there is one. */
  legendary: { actions: LegendaryAction[]; pool: PipGroup | null };
  /** Legendary Resistance, with a total of 1 or more. */
  resistance: PipGroup | null;
};

type Spellcasting = Partial<
  Pick<
    Creature,
    | 'totalSpellSlots'
    | 'usedSpellSlots'
    | 'spellsAndAbilities'
    | 'legendaryActions'
    | 'legendaryResistance'
  >
>;

function counter(
  kind: 'legendaryActions' | 'legendaryResistance',
  label: string,
  uses: Uses | null | undefined,
): PipGroup | null {
  if (!uses || uses.total < 1) return null;
  return { kind, key: kind, label, total: uses.total, used: Math.min(uses.used, uses.total) };
}

/**
 * The card's rows. A level shows if it has slots, used slots (a battle saved
 * with used slots but no total shows that many, all spent) or spells.
 */
export function spellRows({
  totalSpellSlots,
  usedSpellSlots,
  spellsAndAbilities = [],
  legendaryActions,
  legendaryResistance,
}: Spellcasting): SpellRowsModel {
  const actions = spellsAndAbilities.filter(
    (entry): entry is LegendaryAction => entry.usedAs === 'legendaryAction',
  );
  const slotSpells = spellsAndAbilities.filter(
    (entry): entry is SlotSpell => entry.usedAs === 'slots',
  );
  const slotLevels = SPELL_LEVELS.flatMap((level, i): SlotLevel[] => {
    const spells = slotSpells.filter((spell) => spell.level === i + 1);
    const total = totalSpellSlots?.[level] || 0;
    const used = usedSpellSlots?.[level] || 0;
    const shown = total || used;
    if (shown === 0 && spells.length === 0) return [];
    const pips = { kind: 'slot' as const, key: level, label: level, total: shown };
    return [{ pips: { ...pips, used: Math.min(used, shown) }, spells }];
  });
  const levelled = (spell: SlotSpell) => !!spell.level && spell.level >= 1 && spell.level <= 9;
  return {
    slotLevels,
    unlevelled: slotSpells.filter((spell) => !levelled(spell)),
    limited: spellsAndAbilities.flatMap((entry) =>
      entry.usedAs === 'limitedUse'
        ? [
            {
              entry,
              pips: {
                kind: 'limitedUse' as const,
                key: entry.id,
                label: entry.name,
                total: entry.total,
                used: Math.min(entry.used, entry.total),
              },
            },
          ]
        : [],
    ),
    atWill: spellsAndAbilities.filter((entry): entry is AtWillSpell => entry.usedAs === 'atWill'),
    // The pool exists only while the Creature has a Legendary Action.
    legendary: {
      actions,
      pool:
        actions.length > 0
          ? counter('legendaryActions', 'Legendary Action', legendaryActions)
          : null,
    },
    resistance: counter('legendaryResistance', 'Legendary Resistance', legendaryResistance),
  };
}

export const hasSpellRows = (rows: SpellRowsModel) =>
  rows.slotLevels.length +
    rows.unlevelled.length +
    rows.limited.length +
    rows.atWill.length +
    rows.legendary.actions.length +
    (rows.resistance ? 1 : 0) >
  0;

/** Whether a Legendary Action can be taken: its pool pays its cost, and it isn't marked. */
export function canTake(action: LegendaryAction, pool: PipGroup | null) {
  if (action.oncePerTurn && action.usedThisTurn) return false;
  return !!pool && pool.total - pool.used >= action.cost;
}

export function isAvailable({ total, used }: Counted, index: number) {
  return index < total - used;
}

export function pipName(pips: PipGroup, index: number) {
  const place = `${index + 1} of ${pips.total}`;
  const state = isAvailable(pips, index) ? 'available' : 'spent';
  const what = {
    slot: `${pips.label}-level slot`,
    limitedUse: `${pips.label} use`,
    legendaryActions: pips.label,
    legendaryResistance: pips.label,
  }[pips.kind];
  return `${what} ${place}, ${state}`;
}

/** A Limited Use's limit, as its row says it: "2/day", "1/rest", "Recharge 5–6". */
export function limitLabel(limit: Limit, total: number) {
  if (limit.type === 'recharge')
    return limit.from === 6 ? 'Recharge 6' : `Recharge ${limit.from}–6`;
  return `${total}/${limit.type === 'perDay' ? 'day' : 'rest'}`;
}

/** A level as the forms name it: "Cantrip", "3rd", or "No level". */
export function levelLabel(level: number | null | undefined) {
  if (level === 0) return 'Cantrip';
  if (level && level >= 1 && level <= 9) return SPELL_LEVELS[level - 1];
  return 'No level';
}
