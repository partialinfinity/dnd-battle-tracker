import type { Creature } from '../../src/domain/types';

/**
 * A Creature missing fields: one saved by an older version of the battle
 * tracker, or a test's minimal creature. The code under test has to cope.
 */
export function partialCreature(fields: { [Field in keyof Creature]?: unknown }): Creature {
  return fields as Creature;
}
