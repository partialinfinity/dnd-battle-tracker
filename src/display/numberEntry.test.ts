import { readNumberEntry } from './numberEntry';

vi.mock('../util/random', () => ({ default: vi.fn() }));
import random from '../util/random';

describe('readNumberEntry', () => {
  it.each([
    ['15', 15],
    [' 3 ', 3],
    ['-2', -2],
    ['0', 0],
  ])('reads %j as %i', (text, value) => {
    expect(readNumberEntry(text)).toBe(value);
  });

  it('rolls dice notation', () => {
    vi.mocked(random).mockReturnValueOnce(0.5);
    expect(readNumberEntry('1d20+2')).toBe(13);
  });

  it.each(['', 'abc', '1.5', 'd'])('rejects %j', (text) => {
    expect(readNumberEntry(text)).toBeNull();
  });
});
