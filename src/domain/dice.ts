import random from '../util/random';
import type { DiceRoll, DiceTerm, KeptDiceRoll } from './types';

const whiteSpace = /\s/g;
const multipliedDice = /^(\d*)d(\d+)$/;
const operators = ['+', '-'];
const MAX_DIE_SIZE = 1000;

/** An NdM term's count and die size, or null for one that isn't. */
function diceIn(term: string): { count: number; size: number } | null {
  const dice = multipliedDice.exec(term);
  if (!dice) return null;
  const [, count, size] = dice;
  return { count: count === '' ? 1 : parseInt(count, 10), size: parseInt(size, 10) };
}

function validateLength(notation: string) {
  return notation.length <= 500;
}

function validateSyntax(notation: string) {
  // No two alternatives can start with the same character, so a mismatch
  // fails in linear time instead of backtracking exponentially.
  return /^(\d|[+-][d\d]|d\d)+$/.test(notation);
}

function calculateTotal(total: number, expression: string) {
  return total + parseInt(expression, 10);
}

function validateTotalRolls(notation: string) {
  const multipliers = notation.match(/\d+d/g);
  if (!multipliers) return true;
  const totalRolls = multipliers.reduce(
    (total, multiplier) => calculateTotal(total, multiplier.replace('d', '')),
    0,
  );
  return totalRolls <= 500;
}

// Each term between the operators is a whole number, or NdM with at least
// one die of at least one side: never 0d6, d0 or a die past d1000.
function validateTerms(notation: string) {
  return notation
    .split(/[+-]/)
    .filter(Boolean)
    .every((term) => {
      if (/^\d+$/.test(term)) return true;
      const dice = diceIn(term);
      return !!dice && dice.count >= 1 && isDieSize(dice.size);
    });
}

const isDieSize = (size: number) => size >= 1 && size <= MAX_DIE_SIZE;

export function validateDiceNotation(notation: string | number) {
  const standardisedNotation = notation.toString().replace(whiteSpace, '').toLowerCase();

  const isValid =
    validateLength(standardisedNotation) &&
    validateSyntax(standardisedNotation) &&
    validateTerms(standardisedNotation) &&
    validateTotalRolls(standardisedNotation);

  return isValid ? standardisedNotation : false;
}

function rollDice(size: number) {
  return Math.floor(random() * size + 1).toString();
}

function rollAllDice(term: string) {
  // Only called on terms that passed validateTerms, so they always read.
  const { count, size } = diceIn(term)!;
  return Array.from({ length: count }, () => rollDice(size));
}

function getRawTerms(notation: string) {
  return Array.from(notation).reduce<string[]>((terms, char) => {
    const currentTerm = terms[terms.length - 1];
    const isNewTerm =
      currentTerm === undefined || operators.includes(currentTerm) || operators.includes(char);

    if (isNewTerm) return [...terms, char];

    const updatedTerm = `${currentTerm}${char}`;
    const otherTerms = terms.slice(0, -1);
    return [...otherTerms, updatedTerm];
  }, []);
}

function parseRawTerms(terms: string[]) {
  return terms.map((term): DiceTerm => {
    if (term.includes('d')) {
      return {
        type: 'dice',
        term,
        rolls: rollAllDice(term),
      };
    }

    const type = operators.includes(term) ? 'operator' : 'integer';
    return {
      type,
      term,
    };
  });
}

// Adds the terms up, each with the sign of the operator before it. Numbers
// are read as decimal, so 010 is 10.
function calculateResult(terms: DiceTerm[]): number {
  let sign = 1;
  let total = 0;
  for (const term of terms) {
    if (term.type === 'operator') {
      sign = term.term === '-' ? -1 : 1;
      continue;
    }
    const value =
      term.type === 'dice'
        ? term.rolls.reduce((sum, rolled) => sum + parseInt(rolled, 10), 0)
        : parseInt(term.term, 10);
    total += sign * value;
  }
  return total;
}

export default function roll(notation: string | number | undefined): DiceRoll {
  if (notation === undefined || notation === '') return { result: null };

  const standardisedNotation = validateDiceNotation(notation);

  if (!standardisedNotation) return { result: new Error(`invalid dice notation: ${notation}`) };

  const rawTerms = getRawTerms(standardisedNotation);
  const terms = parseRawTerms(rawTerms);
  const result = calculateResult(terms);
  return { result, terms };
}

/** A roll as a Creature keeps it: none for one that failed, which can't be saved. */
export function keptRoll(rolled: DiceRoll): KeptDiceRoll | null {
  const { result, terms } = rolled;
  if (result instanceof Error) return null;
  return terms ? { result, terms } : { result };
}
