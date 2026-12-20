import { deriveBattleKey, sealMessage } from './battleKey';
import { derivePlayerKeys } from './playerKeys';
import { toBase64Url } from './base64url';
import { generateSecret } from './secret';
import { generatePlayerKey, playerIdOf } from './playerIdentity';
import { openIntent, openPlayerFrame, sealHello, sealIntent } from './playerMessages';

const battleKey = () => deriveBattleKey(generateSecret());

describe('A hello', () => {
  it('opens for the Dungeon Master, who works out the Player ID from its key', async () => {
    const key = await battleKey();
    const playerKey = generatePlayerKey();
    const sealed = await sealHello(key, { playerKey, counter: 3, displayName: 'Alice' });

    expect(await openPlayerFrame(key, sealed)).toEqual({
      type: 'hello',
      playerId: await playerIdOf(playerKey),
      playerKey,
      counter: 3,
      displayName: 'Alice',
    });
  });

  it('carries no Player ID, and nothing readable without the Battle Key', async () => {
    const key = await battleKey();
    const playerKey = generatePlayerKey();
    const sealed = await sealHello(key, { playerKey, counter: 0, displayName: 'Alice' });
    const seen = new TextDecoder().decode(sealed);
    for (const hidden of [playerKey, await playerIdOf(playerKey), 'Alice']) {
      expect(seen).not.toContain(hidden);
    }
  });

  it.each([
    ['a control character', 'Ali\u0007ce'],
    ['a right-to-left override', 'Ali\u202ece'],
    ['a zero-width space', 'Ali\u200bce'],
    ['a byte order mark', '\ufeffAlice'],
    ['a line break', 'Alice\nBob'],
    ['a tab', 'Alice\tBob'],
  ])('with %s in its name leaves the Player unnamed', async (_, displayName) => {
    const key = await battleKey();
    const playerKey = generatePlayerKey();
    const sealed = await sealHello(key, { playerKey, counter: 1, displayName });
    expect(await openPlayerFrame(key, sealed)).toMatchObject({
      type: 'hello',
      playerId: await playerIdOf(playerKey),
      displayName: '',
    });
  });

  it.each([
    ['an emoji built with a joiner', 'Alice 👩‍🚀'],
    ['accents', 'Zoë Åsa'],
  ])('keeps a name with %s', async (_, displayName) => {
    const key = await battleKey();
    const sealed = await sealHello(key, {
      playerKey: generatePlayerKey(),
      counter: 1,
      displayName,
    });
    expect(await openPlayerFrame(key, sealed)).toMatchObject({ displayName });
  });

  it('is dropped when sealed under another Battle Key', async () => {
    const sealed = await sealHello(await battleKey(), {
      playerKey: generatePlayerKey(),
      counter: 0,
      displayName: '',
    });
    expect(await openPlayerFrame(await battleKey(), sealed)).toBeNull();
  });

  it.each([
    ['not JSON', 'hello'],
    ['an unknown type', { type: 'battle', battle: {} }],
    [
      'a key that is not 256 bits',
      { type: 'hello', playerKey: 'short', counter: 0, displayName: '' },
    ],
    ['a negative counter', { type: 'hello', playerKey: 'K', counter: -1, displayName: '' }],
    [
      'a counter that is not a whole number',
      { type: 'hello', playerKey: 'K', counter: 1.5, displayName: '' },
    ],
    [
      'a name over 40 characters',
      { type: 'hello', playerKey: 'K', counter: 0, displayName: 'x'.repeat(41) },
    ],
    ['a name that is not text', { type: 'hello', playerKey: 'K', counter: 0, displayName: 7 }],
  ])('is dropped when it holds %s', async (_, body: string | Record<string, unknown>) => {
    const key = await battleKey();
    // K stands for a real Player key: only the field under test is wrong.
    const message =
      typeof body === 'string'
        ? body
        : JSON.stringify(
            body.playerKey === 'K' ? { ...body, playerKey: generatePlayerKey() } : body,
          );
    expect(await openPlayerFrame(key, await sealMessage(key, message))).toBeNull();
  });
});

describe('An intent', () => {
  const damage = { op: 'damage', creatureId: 4, amount: 7 } as const;

  async function sealed(counter = 5) {
    const key = await battleKey();
    const playerKey = generatePlayerKey();
    const playerId = await playerIdOf(playerKey);
    const intentKey = (await derivePlayerKeys(playerKey)).intentKey;
    const bytes = await sealIntent(key, { playerId, intentKey, counter, intent: damage });
    return { key, playerKey, playerId, intentKey, bytes };
  }

  it('opens twice: the Battle Key gives the Player ID, their Player key the counter and intent', async () => {
    const { key, playerKey, playerId, bytes } = await sealed();
    const frame = await openPlayerFrame(key, bytes);
    expect(frame).toEqual({ type: 'intent', playerId, inner: expect.any(String) });
    const opened = await openIntent(
      (await derivePlayerKeys(playerKey)).intentKey,
      frame!.type === 'intent' ? frame!.inner : '',
    );
    expect(opened).toEqual({ counter: 5, intent: damage });
  });

  it("can't be read past the outer seal by anyone without their Player key", async () => {
    const { key, bytes } = await sealed();
    const frame = await openPlayerFrame(key, bytes);
    const inner = frame!.type === 'intent' ? frame!.inner : '';
    expect(inner).not.toContain('damage');
    expect(
      await openIntent((await derivePlayerKeys(generatePlayerKey())).intentKey, inner),
    ).toBeNull();
  });

  it('shows the relay nothing, not even the Player ID', async () => {
    const { playerId, bytes } = await sealed();
    expect(new TextDecoder().decode(bytes)).not.toContain(playerId);
  });

  it.each([
    ['a negative counter', { counter: -1, intent: damage }],
    ['a fractional counter', { counter: 1.5, intent: damage }],
    ['no intent', { counter: 1 }],
    ['an intent with no Creature', { counter: 1, intent: { op: 'damage', amount: 7 } }],
    ['an intent with no op', { counter: 1, intent: { creatureId: 4, amount: 7 } }],
  ])('is dropped with %s inside', async (_, body) => {
    const playerKey = generatePlayerKey();
    const intentKey = (await derivePlayerKeys(playerKey)).intentKey;
    const inner = await sealMessage(intentKey, JSON.stringify(body));
    const text = toBase64Url(inner);
    expect(await openIntent(intentKey, text)).toBeNull();
  });

  it('is dropped at the outer seal without a Player ID or an inner seal', async () => {
    const key = await battleKey();
    for (const body of [
      { type: 'intent', inner: 'abc' },
      { type: 'intent', playerId: 'x' },
    ]) {
      const bytes = await sealMessage(key, JSON.stringify(body));
      expect(await openPlayerFrame(key, bytes)).toBeNull();
    }
  });
});
