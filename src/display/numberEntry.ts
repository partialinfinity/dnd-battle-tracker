import roll from '../domain/dice';

const wholeNumber = /^-?\d+$/;

/** Reads a whole number, or rolls dice notation ("1d20+2"). Anything else is null. */
export function readNumberEntry(text: string): number | null {
  const trimmed = text.trim();
  if (wholeNumber.test(trimmed)) return parseInt(trimmed, 10);
  const { result } = roll(trimmed);
  return typeof result === 'number' ? result : null;
}
