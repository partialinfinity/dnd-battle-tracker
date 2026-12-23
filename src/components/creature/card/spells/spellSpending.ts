import type { SpellEdits } from './spellEdits';
import type { SpellLineText } from './SpellLine';
import { reactionOf } from '../../../../display/reaction';
import { isAvailable, type PipGroup } from '../../../../display/spellRows';
import { locateSpell, usesReaction } from '../../../../state/SpellsAndAbilitiesManager';
import type {
  DisplayedCreature,
  LegendaryAction,
  LimitedUse,
  Spell,
  SpellLevel,
} from '../../../../domain/types';

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

/**
 * What the card's pills and pips do: each spends or restores, and reports what
 * it did to `onLine`, with an Undo that puts back what was there before.
 */
export default function spellSpending({
  creature,
  edits,
  active,
  onLine,
}: {
  creature: DisplayedCreature;
  edits: SpellEdits;
  /** It is this Creature's turn: a Reaction spell used now marks nothing. */
  active: boolean;
  onLine: (line: SpellLineText | null) => void;
}) {
  const { id: creatureId, totalSpellSlots, usedSpellSlots } = creature;
  const entries = creature.spellsAndAbilities ?? [];

  /**
   * Reports a use. A spell used by its pill, during another Creature's turn,
   * that uses a Reaction marks its Reaction, and the line and Undo say so.
   */
  const spent = (text: string, spell: Spell | undefined, undo: () => void) => {
    const located = spell && locateSpell(entries, spell.id);
    const reacts =
      !!located &&
      !active &&
      reactionOf(creature).state === 'available' &&
      usesReaction(located.entry, located.spell);
    if (!reacts) {
      onLine({ text, undo });
      return;
    }
    edits.setReactionUsed(creatureId, true);
    onLine({
      text: `${text} · Reaction used`,
      undo: () => {
        undo();
        edits.setReactionUsed(creatureId, false);
      },
    });
  };

  const spendSlot = (level: SpellLevel, spell?: Spell) => {
    const total = totalSpellSlots?.[level] ?? 0;
    const used = Math.min(usedSpellSlots?.[level] ?? 0, total);
    if (used >= total) return;
    edits.addUsedSpellSlots(creatureId, level, used + 1);
    const text = `Used a ${level}-level slot${spell ? `: ${spell.name}` : ''}`;
    spent(text, spell, () => edits.addUsedSpellSlots(creatureId, level, used));
  };

  const spendLimitedUse = (entry: LimitedUse, spell?: Spell) => {
    if (entry.used >= entry.total) return;
    edits.setLimitedUseUsed(creatureId, entry.id, entry.used + 1);
    const text = `Used ${spell?.name ?? entry.name}`;
    spent(text, spell, () => edits.setLimitedUseUsed(creatureId, entry.id, entry.used));
  };

  /** Takes a Legendary Action from the pool; one marked this turn is taken back. */
  const takeAction = (action: LegendaryAction, pool: PipGroup) => {
    edits.takeLegendaryAction(creatureId, action.id);
    if (action.oncePerTurn && action.usedThisTurn) {
      onLine({ text: `Took back ${action.name}` });
      return;
    }
    onLine({
      text: `Took ${action.name}: ${plural(action.cost, 'Legendary Action')}`,
      undo: () =>
        action.oncePerTurn
          ? edits.takeBackLegendaryAction(creatureId, action.id)
          : edits.setLegendaryActionsUsed(creatureId, pool.used),
    });
  };

  const setUsed = (pips: PipGroup, used: number) => {
    if (pips.kind === 'slot') edits.addUsedSpellSlots(creatureId, pips.key, used);
    else if (pips.kind === 'limitedUse') edits.setLimitedUseUsed(creatureId, pips.key, used);
    else if (pips.kind === 'legendaryActions') edits.setLegendaryActionsUsed(creatureId, used);
    else edits.setLegendaryResistanceUsed(creatureId, used);
  };

  /** Uses an available pip, or restores a spent one. */
  const tapPip = (pips: PipGroup, index: number) => {
    if (!isAvailable(pips, index)) {
      setUsed(pips, pips.used - 1);
      onLine(null);
    } else if (pips.kind === 'slot') {
      spendSlot(pips.key);
    } else if (pips.kind === 'limitedUse') {
      spendLimitedUse(entries.find(({ id }) => id === pips.key) as LimitedUse);
    } else {
      setUsed(pips, pips.used + 1);
      onLine({ text: `Used a ${pips.label}`, undo: () => setUsed(pips, pips.used) });
    }
  };

  return { spendSlot, spendLimitedUse, takeAction, tapPip };
}
