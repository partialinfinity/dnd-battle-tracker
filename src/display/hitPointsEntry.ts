import roll from '../domain/dice';

/** An amount of hit points typed in the HP field, and the dice behind it. */
export type HitPointsEntry = { amount: number; detail: string | null };

const plainNumber = /^\d+$/;

/**
 * Reads the HP field: a whole number, or dice notation that is rolled
 * ("2d6+3"). Nothing, or anything that doesn't come to at least 1, is null.
 */
export function readHitPointsEntry(text: string): HitPointsEntry | null {
  const trimmed = text.trim();
  if (plainNumber.test(trimmed)) {
    const amount = parseInt(trimmed, 10);
    return amount > 0 ? { amount, detail: null } : null;
  }

  const { result, terms } = roll(trimmed);
  if (typeof result !== 'number' || !terms || result < 1) return null;
  const rolled = terms
    .map((term) => (term.type === 'dice' ? term.rolls.join('+') : term.term))
    .join('');
  return { amount: result, detail: `${trimmed.replace(/\s/g, '')}: ${rolled}` };
}

/** What the HP field's status line says after a change. */
export function hitPointsMessage(change: 'damage' | 'heal', { amount, detail }: HitPointsEntry) {
  const verb = change === 'damage' ? 'Damaged' : 'Healed';
  return detail ? `${verb} ${amount} (${detail})` : `${verb} ${amount}`;
}
