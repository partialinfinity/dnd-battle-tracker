import type { Secret } from './secret';
import { generateSecret } from './secret';
import { deriveBattleKeyText, importBattleKey, openMessage, sealMessage } from './battleKey';

// Worked out with Node's own crypto: HKDF-SHA-256 of the secret, empty salt,
// info "dnd-battle-tracker shared-battle key v1", as base64url.
const knownSecret = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f' as Secret;
const knownKeyText = 'F4XodqcqClIBOd3s07y0XVI6b85mLWcdb5iFPF9oN6g';

async function freshKey() {
  return (await importBattleKey(await deriveBattleKeyText(generateSecret())))!;
}

describe('Battle Key', () => {
  it('is HKDF-SHA-256 of the secret, as 43 base64url characters', async () => {
    expect(await deriveBattleKeyText(knownSecret)).toBe(knownKeyText);
  });

  it.each([
    ['nothing', ''],
    ['too short', knownKeyText.slice(1)],
    ['too long', `${knownKeyText}A`],
    ['padding', `${knownKeyText}=`],
    ['base64 rather than base64url', knownKeyText.replace('-', '+').replace('O', '/')],
  ])('refuses %s', async (_, text) => {
    expect(await importBattleKey(text)).toBeNull();
  });

  it('round-trips a message', async () => {
    const key = await freshKey();
    const sealed = await sealMessage(key, '{"type":"stopped"}');
    expect(await openMessage(key, sealed)).toBe('{"type":"stopped"}');
  });

  it('never shows the message in what it sends', async () => {
    const sealed = await sealMessage(await freshKey(), 'Ambusher');
    expect(new TextDecoder().decode(sealed)).not.toContain('Ambusher');
  });

  it('uses a fresh 96-bit IV for every message', async () => {
    const key = await freshKey();
    const [one, two] = [await sealMessage(key, 'same'), await sealMessage(key, 'same')];
    expect(one.slice(0, 12)).not.toEqual(two.slice(0, 12));
    // IV, then the text and GCM's 128-bit tag.
    expect(one.byteLength).toBe(12 + 4 + 16);
  });

  it('refuses a tampered message', async () => {
    const key = await freshKey();
    const sealed = await sealMessage(key, 'Round 3');
    for (const index of [0, 12, sealed.byteLength - 1]) {
      const tampered = sealed.slice();
      tampered[index] ^= 1;
      expect(await openMessage(key, tampered)).toBeNull();
    }
    expect(await openMessage(key, sealed.slice(0, 20))).toBeNull();
  });

  it('refuses a message sealed with another key', async () => {
    const sealed = await sealMessage(await freshKey(), 'Round 3');
    expect(await openMessage(await freshKey(), sealed)).toBeNull();
  });
});
