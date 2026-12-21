import { wholeNumberAbove0 } from '../util/number';

/**
 * An Armor Class as a Creature keeps it: a whole number above 0, or none. The
 * create creature form gives the text typed, and saves from before #283 kept
 * that text, so text holding such a number ("20", "20.0") counts too.
 */
export function armorClassFrom(value: unknown): number | null {
  const typed = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return wholeNumberAbove0(typed);
}
