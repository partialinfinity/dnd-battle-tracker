import random from '../util/random';
import type { DiceRoll, DiceTerm, KeptDiceRoll } from './types';

const whiteSpace = /\s/g;
const multipliedDice = /(\d+)?d(\d*)/;
const operators = ['+', '-'];
const calculate = eval;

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

export function validateDiceNotation(notation: string | number) {
  const standardisedNotation = notation.toString().replace(whiteSpace, '').toLowerCase();

  const isValid =
    validateLength(standardisedNotation) &&
    validateSyntax(standardisedNotation) &&
    validateTotalRolls(standardisedNotation);

  return isValid ? standardisedNotation : false;
}

function rollDice(diceType: string) {
  return Math.floor(random() * Number(diceType) + 1).toString();
}

function rollAllDice(term: string) {
  // Only called on terms that contain a d, so the pattern always matches.
  const [, multiplier, diceType] = term.match(multipliedDice)!;
  return Array.from({ length: Number(multiplier) || 1 }).map(() => rollDice(diceType));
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

function calculateResult(terms: DiceTerm[]): number {
  const equation = terms.reduce((acc, term) => {
    if (term.type !== 'dice') {
      return `${acc}${term.term}`;
    }
    return `${acc}(${term.rolls.join('+')})`;
  }, '');

  return calculate(equation);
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
