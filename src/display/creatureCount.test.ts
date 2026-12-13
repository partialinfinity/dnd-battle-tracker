import { formatCreatureCount } from './creatureCount';

describe('formatCreatureCount', () => {
  it.each([
    [0, '0 Creatures'],
    [1, '1 Creature'],
    [3, '3 Creatures'],
  ])('reads %i as "%s"', (count, text) => {
    expect(formatCreatureCount(count)).toBe(text);
  });
});
