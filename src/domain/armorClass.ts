/**
 * An Armor Class as a Creature keeps it: a whole number above 0, or none. The
 * create creature form gives the text that was typed, and saves from before
 * #283 kept that text, so a whole number written as text counts too.
 */
export function armorClassFrom(value: unknown): number | null {
  const number = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value;
  return Number.isSafeInteger(number) && (number as number) > 0 ? (number as number) : null;
}
