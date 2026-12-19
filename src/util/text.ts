/** Text as a form would take it: trimmed, not blank, and not too long. Null otherwise. */
export function textWithin(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}
