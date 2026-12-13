import { loadPlayerIdentity, playerIdOf, saveDisplayName, takeNextCounter } from './playerIdentity';

const BATTLE = 'B'.repeat(52);
const OTHER_BATTLE = 'C'.repeat(52);

describe('A Player identity', () => {
  it('is a 256-bit key, with a counter, and no name until the Player joins', () => {
    const identity = loadPlayerIdentity(BATTLE);
    expect(identity.playerKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(identity.counter).toBe(0);
    expect(identity.displayName).toBeNull();
  });

  it('is kept on reload', () => {
    const first = loadPlayerIdentity(BATTLE);
    expect(loadPlayerIdentity(BATTLE)).toEqual(first);
  });

  it('is new for each Battle ID', () => {
    expect(loadPlayerIdentity(OTHER_BATTLE).playerKey).not.toBe(
      loadPlayerIdentity(BATTLE).playerKey,
    );
  });

  it('keeps its display name, blank included', () => {
    loadPlayerIdentity(BATTLE);
    saveDisplayName(BATTLE, '');
    expect(loadPlayerIdentity(BATTLE).displayName).toBe('');
    saveDisplayName(BATTLE, 'Alice');
    expect(loadPlayerIdentity(BATTLE).displayName).toBe('Alice');
  });

  it('starts again when what is stored is not an identity', () => {
    window.localStorage.setItem(`player:${BATTLE}`, '{"playerKey":"oops"}');
    expect(loadPlayerIdentity(BATTLE).playerKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("has a Player ID that is its key's SHA-256", async () => {
    // SHA-256 of 32 zero bytes, in base64url.
    expect(await playerIdOf('A'.repeat(43))).toBe('Zmh6rfhivXdsj8GLjp-OIAiXFIVu4jOzkCpZHQ1fKSU');
  });

  it('counts up before each message, and keeps the count on reload', () => {
    const { counter } = loadPlayerIdentity(BATTLE);
    expect(takeNextCounter(BATTLE)).toBe(counter + 1);
    expect(takeNextCounter(BATTLE)).toBe(counter + 2);
    expect(loadPlayerIdentity(BATTLE).counter).toBe(counter + 2);
  });
});
