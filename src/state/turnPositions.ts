import Creatures from '../domain/creatures';
import Encounter from '../domain/Encounter';
import type { Battle } from '../domain/types';

/**
 * Where a Creature stands in the round: had its turn (done), has it (active),
 * gets it when Next turn is pressed (next), or is still to come (todo).
 */
export type TurnPosition = 'done' | 'active' | 'next' | 'todo';

/** Tells one turn of a Battle from every other: it changes whenever the turn moves. */
export function getTurnKey(round: number, activeCreatureId: number | null): string {
  return `${round}:${activeCreatureId}`;
}

// Whoever the turn engine moves to next, or null if it can't move.
function nextTurn({ creatures, round, turn, turns }: Battle): number | null {
  // The engine sorts the list it is given: give it copies.
  const copies = creatures.map((creature) => ({ ...creature }));
  try {
    return new Encounter(new Creatures(copies), round, turn ?? null, turns ?? []).nextTurn().turn;
  } catch {
    // A Creature without initiative stops the turn moving on.
    return null;
  }
}

/** Each Creature's place in the round, by id, from the turn engine. */
export function getTurnPositions(battle: Battle): Record<number, TurnPosition> {
  const { creatures, round, turn, turns = [] } = battle;
  const next = round > 0 ? nextTurn(battle) : null;

  return Object.fromEntries(
    creatures.map(({ id }): [number, TurnPosition] => {
      if (round === 0) return [id, 'todo'];
      if (id === turn) return [id, 'active'];
      if (id === next) return [id, 'next'];
      return [id, turns.includes(id) ? 'done' : 'todo'];
    }),
  );
}

/**
 * The same, from list order alone, for a Player Session: its Shared Battle
 * carries no turn history. Done before the Active Creature, next after it.
 */
export function getTurnPositionsByOrder(
  ids: number[],
  activeId: number | null,
): Record<number, TurnPosition> {
  const activeIndex = activeId === null ? -1 : ids.indexOf(activeId);
  return Object.fromEntries(
    ids.map((id, i): [number, TurnPosition] => {
      if (activeIndex < 0) return [id, 'todo'];
      if (i === activeIndex) return [id, 'active'];
      if (ids.length > 1 && i === (activeIndex + 1) % ids.length) return [id, 'next'];
      return [id, i < activeIndex ? 'done' : 'todo'];
    }),
  );
}
