import { act, renderHook, waitFor } from '@testing-library/react';
import useDungeonMasterSharing from './useDungeonMasterSharing';
import { connectDungeonMaster } from './dungeonMasterClient';
import { deriveBattleId } from './battleId';
import { generateSecret } from './secret';
import { MAX_ROSTER_PLAYERS } from './roster';
import defaultState from '../../test/fixtures/battle';
import type { Battle } from '../domain/types';
import type { OpenedHello } from './playerMessages';

vi.mock('./dungeonMasterClient', () => ({ connectDungeonMaster: vi.fn() }));

const forget = vi.fn();

async function sharedBattle(): Promise<Battle> {
  const battleSecret = generateSecret();
  return {
    ...defaultState,
    sharing: 'sharing',
    battleSecret,
    battleId: await deriveBattleId(battleSecret),
  };
}

describe("The Dungeon Master's Players, heard over the connection", () => {
  // Off for the other unit tests (vitest.setup.ts): this one shares.
  beforeAll(() => {
    globalThis.__SHARING__ = true;
  });
  afterAll(() => {
    globalThis.__SHARING__ = false;
  });

  beforeEach(() => {
    forget.mockReset();
    vi.mocked(connectDungeonMaster).mockReturnValue({
      publish: vi.fn(),
      forget,
      close: vi.fn(),
      suspend: vi.fn(),
    } as unknown as ReturnType<typeof connectDungeonMaster>);
  });

  it('keeps the keys of at most 50 Players after 60 hellos from new keys', async () => {
    const battle = await sharedBattle();
    renderHook(() => useDungeonMasterSharing(battle, vi.fn()));
    await waitFor(() => expect(connectDungeonMaster).toHaveBeenCalled());
    const { onHello } = vi.mocked(connectDungeonMaster).mock.lastCall![0];

    act(() => {
      for (let i = 0; i < 60; i += 1) {
        const hello: OpenedHello = {
          type: 'hello',
          playerId: `p${i}`,
          playerKey: `key-${i}`,
          counter: 1,
          displayName: '',
        };
        onHello!(hello);
      }
    });

    const forgotten = forget.mock.calls.map(([playerId]) => playerId);
    expect(forgotten).toEqual(Array.from({ length: 60 - MAX_ROSTER_PLAYERS }, (_, i) => `p${i}`));
  });
});
