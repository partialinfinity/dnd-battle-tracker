import {
  deriveBattleId,
  formatBattleId,
  generateSecret,
  parseBattleId,
  verifySecret,
} from './battleId';

// SHA-256(00 01 … 0f) starts be45cb2605bf36b…: its first 60 bits in Crockford base32.
const knownSecret = '000102030405060708090a0b0c0d0e0f';
const knownBattleId = 'QS2WP9G5QWVB';

describe('Battle ID', () => {
  it('generates a 128-bit secret, written as 32 hex characters', () => {
    const secret = generateSecret();
    expect(secret).toMatch(/^[0-9a-f]{32}$/);
    expect(generateSecret()).not.toBe(secret);
  });

  it('derives the Battle ID from the first 60 bits of the secret’s SHA-256', async () => {
    expect(await deriveBattleId(knownSecret)).toBe(knownBattleId);
  });

  it('derives 12 Crockford base32 characters from any secret', async () => {
    const battleId = await deriveBattleId(generateSecret());
    expect(battleId).toMatch(/^[0-9A-HJKMNP-TV-Z]{12}$/);
  });

  it('formats a Battle ID as XXXX-XXXX-XXXX', () => {
    expect(formatBattleId(knownBattleId)).toBe('QS2W-P9G5-QWVB');
  });

  it.each([
    ['QS2WP9G5QWVB', 'QS2WP9G5QWVB'],
    ['QS2W-P9G5-QWVB', 'QS2WP9G5QWVB'],
    ['qs2w-p9g5-qwvb', 'QS2WP9G5QWVB'],
    [' qs2wp9g5qwvb ', 'QS2WP9G5QWVB'],
    ['iLoO-0000-1111', '110000001111'],
  ])('parses %j as %j', (input, expected) => {
    expect(parseBattleId(input)).toBe(expected);
  });

  it.each([
    ['too short', 'QS2WP9G5QWV'],
    ['too long', 'QS2WP9G5QWVBX'],
    ['a U, which Crockford leaves out', 'QS2WP9G5QWVU'],
    ['other punctuation', 'QS2W_P9G5_QWVB'],
    ['nothing', ''],
    ['an old 11-character id', 'V1StGXR8_Z5'],
  ])('rejects %s', (_, input) => {
    expect(parseBattleId(input)).toBeNull();
  });

  it('verifies the secret a Battle ID was derived from', async () => {
    expect(await verifySecret(knownSecret, knownBattleId)).toBe(true);
  });

  it('refuses any other secret', async () => {
    expect(await verifySecret(generateSecret(), knownBattleId)).toBe(false);
    expect(await verifySecret('not-hex', knownBattleId)).toBe(false);
    expect(await verifySecret(`${knownSecret}00`, knownBattleId)).toBe(false);
  });
});
