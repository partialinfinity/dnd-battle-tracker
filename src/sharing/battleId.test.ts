import {
  deriveBattleId,
  deriveProof,
  displayBattleId,
  generateSecret,
  isOutdatedBattleId,
  parseBattleId,
  verifyProof,
} from './battleId';

// Worked out with Node's own crypto: the proof is HKDF-SHA-256 of the secret
// (empty salt, info "dnd-battle-tracker dungeon-master proof v1"), and the
// Battle ID is the proof's full SHA-256 in Crockford base32.
const knownSecret = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
const knownProof = '7dd97bcea17056c7de314e1fadfc351ae69abef49c0df199b18be7db591cba15';
const knownBattleId = '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40';

describe('Battle ID', () => {
  it('generates a 256-bit secret, written as 64 hex characters', () => {
    const secret = generateSecret();
    expect(secret).toMatch(/^[0-9a-f]{64}$/);
    expect(generateSecret()).not.toBe(secret);
  });

  it('derives the proof the relay sees from the secret, never the secret itself', async () => {
    expect(await deriveProof(knownSecret)).toBe(knownProof);
  });

  it('derives the Battle ID from the full SHA-256 of the proof', async () => {
    expect(await deriveBattleId(knownSecret)).toBe(knownBattleId);
  });

  it('derives 52 Crockford base32 characters from any secret', async () => {
    const battleId = await deriveBattleId(generateSecret());
    expect(battleId).toMatch(/^[0-9A-HJKMNP-TV-Z]{52}$/);
  });

  it('shows its first 12 characters as XXXX-XXXX-XXXX', () => {
    expect(displayBattleId(knownBattleId)).toBe('6J1N-FPRM-G2BH');
  });

  it.each([
    [knownBattleId, knownBattleId],
    [` ${knownBattleId.toLowerCase()} `, knownBattleId],
    [knownBattleId.match(/.{1,4}/g)!.join('-'), knownBattleId],
    [`iLoO${'0'.repeat(48)}`, `1100${'0'.repeat(48)}`],
  ])('parses %j as %j', (input, expected) => {
    expect(parseBattleId(input)).toBe(expected);
  });

  it.each([
    ['too short', knownBattleId.slice(1)],
    ['too long', `${knownBattleId}0`],
    ['a U, which Crockford leaves out', `${knownBattleId.slice(1)}U`],
    ['other punctuation', knownBattleId.replace('G', '_')],
    ['nothing', ''],
    ['an old 12-character Battle ID', 'QS2WP9G5QWVB'],
  ])('rejects %s', (_, input) => {
    expect(parseBattleId(input)).toBeNull();
  });

  it.each([
    ['QS2WP9G5QWVB', true],
    ['qs2w-p9g5-qwvb', true],
    [knownBattleId, false],
    ['nonsense', false],
  ])('knows %j is an old-format Battle ID: %s', (input, outdated) => {
    expect(isOutdatedBattleId(input)).toBe(outdated);
  });

  it('verifies the proof a Battle ID was derived from', async () => {
    expect(await verifyProof(knownProof, knownBattleId)).toBe(true);
  });

  it('refuses the secret itself, and any other proof', async () => {
    expect(await verifyProof(knownSecret, knownBattleId)).toBe(false);
    expect(await verifyProof(await deriveProof(generateSecret()), knownBattleId)).toBe(false);
    expect(await verifyProof('not-hex', knownBattleId)).toBe(false);
    expect(await verifyProof(`${knownProof}00`, knownBattleId)).toBe(false);
  });
});
