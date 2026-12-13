import { deriveBattleKey, sealMessage } from './battleKey';
import { generateSecret } from './secret';
import { generatePlayerKey, playerIdOf } from './playerIdentity';
import { openPlayerFrame, sealHello } from './playerMessages';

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
