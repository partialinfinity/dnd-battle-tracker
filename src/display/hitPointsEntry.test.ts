import { readHitPointsEntry, hitPointsMessage } from './hitPointsEntry';

vi.mock('../util/random', () => ({ default: vi.fn() }));
import random from '../util/random';

describe('readHitPointsEntry', () => {
  it('reads a number', () => {
    expect(readHitPointsEntry('7')).toEqual({ amount: 7, detail: null });
  });

  it('ignores spaces around a number', () => {
    expect(readHitPointsEntry(' 12 ')).toEqual({ amount: 12, detail: null });
  });

  it('rolls dice notation and shows the dice', () => {
    vi.mocked(random).mockReturnValueOnce(0.5).mockReturnValueOnce(0.2);
    expect(readHitPointsEntry('2d6+3')).toEqual({ amount: 9, detail: '2d6+3: 4+2+3' });
  });

  it.each(['', '  ', 'abc', '-3', '0', '2d'])('rejects %j', (text) => {
    expect(readHitPointsEntry(text)).toBeNull();
  });
});

describe('hitPointsMessage', () => {
  it('says how much damage was done', () => {
    expect(hitPointsMessage('damage', { amount: 7, detail: null })).toBe('Damaged 7');
  });

  it('says how much was healed, with the roll', () => {
    expect(hitPointsMessage('heal', { amount: 9, detail: '2d6+3: 4+2+3' })).toBe(
      'Healed 9 (2d6+3: 4+2+3)',
    );
  });
});
