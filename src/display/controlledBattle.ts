import type { DisplayedCreature, RechargePrompt } from '../domain/types';
import type { ControllerView, SharedBattle } from '../sharing/protocol';

/** A Shared Battle as a Controller sees it, with their own Creatures whole. */
export type ControlledBattle = {
  round: number;
  activeCreatureId: number | null;
  creatures: DisplayedCreature[];
  /** The ids of the Creatures they Control. */
  controlled: Set<number>;
  /** Their Creatures' Recharges asking for a roll this turn. */
  rechargePrompts: RechargePrompt[];
};

// The Dungeon Master's order: initiative, then tie-breaker, highest first.
const byInitiative = (a: DisplayedCreature, b: DisplayedCreature) =>
  (b.initiative ?? 0) - (a.initiative ?? 0) ||
  (b.initiativeTieBreaker || 0) - (a.initiativeTieBreaker || 0);

/**
 * The Controller's part laid over the Shared Battle (ADR 0004): each of their
 * Creatures replaces the Shared Battle's version of it, a hidden one takes its
 * place by initiative, and the part's turn, when it has one, is the real one.
 */
export function withControllerView(
  battle: Omit<SharedBattle, 'battleId'>,
  view: ControllerView | null,
): ControlledBattle {
  const { round, activeCreatureId } = view?.turn ?? battle;
  if (!view) {
    return {
      round,
      activeCreatureId,
      creatures: battle.creatures,
      controlled: new Set(),
      rechargePrompts: [],
    };
  }

  const theirs = new Map(view.creatures.map((creature) => [creature.id, creature]));
  const inPlace = battle.creatures.map((creature) => theirs.get(creature.id) ?? creature);
  const shown = new Set(battle.creatures.map(({ id }) => id));
  const hidden = view.creatures.filter(({ id }) => !shown.has(id));
  // A stable sort keeps the Shared Battle's order among equals.
  const creatures = [...inPlace, ...hidden].sort(byInitiative);
  const controlled = new Set(theirs.keys());
  const rechargePrompts = view.creatures.flatMap(({ id, rechargePrompts: ids = [] }) =>
    ids.map((limitedUseId) => ({ creatureId: id, limitedUseId })),
  );
  return { round, activeCreatureId, creatures, controlled, rechargePrompts };
}
