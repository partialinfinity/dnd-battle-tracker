import { deriveViewKey, openView, sealView } from './controllerViews';
import { generatePlayerKey } from './playerIdentity';
import { importBattleKey } from './battleKey';
import type { ControllerView } from './protocol';

const view: ControllerView = {
  creatures: [
    {
      id: 3,
      name: 'Owl',
      alive: true,
      conditions: [],
      notes: [],
      shownToPlayers: false,
      hitPointsShownToPlayers: false,
      healthPoints: 4,
    },
  ],
  turn: { round: 2, activeCreatureId: 3 },
};

describe("A Controller's part", () => {
  it('opens for the Player whose key it was sealed for', async () => {
    const playerKey = generatePlayerKey();
    const part = await sealView(await deriveViewKey(playerKey), view);
    expect(await openView(await deriveViewKey(playerKey), part)).toEqual(view);
  });

  it('shows nothing of the view while sealed', async () => {
    const part = await sealView(await deriveViewKey(generatePlayerKey()), view);
    expect(part).not.toContain('Owl');
  });

  it('is sealed afresh each time', async () => {
    const key = await deriveViewKey(generatePlayerKey());
    expect(await sealView(key, view)).not.toBe(await sealView(key, view));
  });

  it("doesn't open for another Player, nor with the Player key used as it is", async () => {
    const playerKey = generatePlayerKey();
    const part = await sealView(await deriveViewKey(playerKey), view);
    expect(await openView(await deriveViewKey(generatePlayerKey()), part)).toBeNull();
    // The key is derived (HKDF), so a part never opens under the raw Player key.
    expect(await openView((await importBattleKey(playerKey))!, part)).toBeNull();
  });

  it("doesn't open when it isn't a part", async () => {
    const key = await deriveViewKey(generatePlayerKey());
    expect(await openView(key, 'not base64url!')).toBeNull();
    expect(await openView(key, '')).toBeNull();
  });
});
