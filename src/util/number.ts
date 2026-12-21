/** The value if it is a whole number above 0 that JavaScript holds exactly, or null. */
export function wholeNumberAbove0(value: unknown): number | null {
  return Number.isSafeInteger(value) && (value as number) > 0 ? (value as number) : null;
}
