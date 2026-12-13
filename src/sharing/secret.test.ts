import { deriveFromSecret, fromHex, generateSecret, isSecret, toHex } from './secret';
import type { Secret } from './secret';

const knownSecret = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f' as Secret;

describe('Dungeon Master secret', () => {
  it('is 256 random bits, written as 64 lowercase hex characters', () => {
    const secret = generateSecret();
    expect(secret).toMatch(/^[0-9a-f]{64}$/);
    expect(isSecret(secret)).toBe(true);
    expect(generateSecret()).not.toBe(secret);
  });

  it.each([
    ['a 128-bit secret from before ADR 0003', '000102030405060708090a0b0c0d0e0f'],
    ['upper case', knownSecret.toUpperCase()],
    ['not hex', 'z'.repeat(64)],
  ])('is not %s', (_, value) => {
    expect(isSecret(value)).toBe(false);
  });

  it('reads back from its hex', () => {
    expect(toHex(fromHex(knownSecret))).toBe(knownSecret);
  });

  it('derives an independent 256 bits for each purpose', async () => {
    const one = await deriveFromSecret(knownSecret, 'one purpose');
    const other = await deriveFromSecret(knownSecret, 'another purpose');
    expect(one.byteLength).toBe(32);
    expect(toHex(one)).not.toBe(toHex(other));
    expect(toHex(await deriveFromSecret(knownSecret, 'one purpose'))).toBe(toHex(one));
  });
});
