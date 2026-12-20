import type { Secret } from '../sharing/secret';
import type { Battle } from '../domain/types';
import {
  newBattleState,
  resetBattle,
  startSharing,
  suspendSharing,
  resumeSharing,
  stopSharing,
} from './BattleManager';
import { resetCreature } from './CreatureManager';
import defaultState from '../../test/fixtures/battle';

vi.mock('./CreatureManager');

const sharedIdentity = {
  battleId: '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40',
  battleSecret: '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f' as Secret,
};

beforeEach(() => {
  vi.mocked(resetCreature).mockClear();
});

describe('newBattleState', () => {
  test('returns the initial battle state', () => {
    const expected = {
      creatures: [],
      creatureIdCount: 0,
      activeCreature: null,
      focusedCreature: undefined,
      round: 0,
      ariaAnnouncements: [],
      errors: [],
      battleId: undefined,
      battleSecret: undefined,
      sharing: 'notShared',
      battleTrackerVersion: 'test',
      saveFormatVersion: 6,
    };

    expect(newBattleState()).toEqual(expected);
  });
});

describe('resetBattle', () => {
  test('resets to the initial battle state', () => {
    const expected = {
      creatureIdCount: 2,
      activeCreature: null,
      focusedCreature: undefined,
      round: 0,
      ariaAnnouncements: ['battle reset'],
      errors: [],
      battleTrackerVersion: 'test',
    };

    expect(resetBattle(defaultState)).toMatchObject(expected);
    expect(resetCreature).toHaveBeenCalledTimes(2);
  });

  test('resets the battle state, keeping and resetting locked creatures', () => {
    const resetCreature1 = {
      ...defaultState.creatures[1],
      id: 0,
      initiative: undefined,
    };
    const resetCreature2 = {
      ...defaultState.creatures[2],
      id: 1,
      initiative: undefined,
    };
    vi.mocked(resetCreature)
      .mockReturnValueOnce(resetCreature1)
      .mockReturnValueOnce(resetCreature2);
    const expected = {
      creatures: [resetCreature1, resetCreature2],
    };

    expect(resetBattle(defaultState)).toMatchObject(expected);
    expect(resetCreature).toHaveBeenCalledTimes(2);
  });

  test('resets the battle state, keeping its Battle ID, secret and sharing state', () => {
    const state: Battle = { ...defaultState, ...sharedIdentity, sharing: 'suspended' };
    expect(resetBattle(state)).toMatchObject({ ...sharedIdentity, sharing: 'suspended' });
  });
});

describe('sharing', () => {
  const notShared: Battle = { ...defaultState, battleId: undefined, battleSecret: undefined };

  it('starts sharing with a new Battle ID and secret when the Battle has none', () => {
    const state = startSharing(notShared, sharedIdentity);
    expect(state).toMatchObject({ ...sharedIdentity, sharing: 'sharing' });
    expect(state.ariaAnnouncements).toEqual(['sharing started']);
  });

  // An identity or Control planted in a Battle that isn't shared, however it
  // got there, is never what Start Sharing shares (ADR 0007).
  it('starts on the new Battle ID and secret, without Control, when the Battle has some planted', () => {
    const [creature, ...rest] = defaultState.creatures;
    const attacker = { displayName: 'Mallory', highWaterMark: 0 };
    const planted: Battle = {
      ...defaultState,
      ...sharedIdentity,
      sharing: 'notShared',
      creatures: [{ ...creature, controllerId: 'MALLORY' }, ...rest],
      controllers: { MALLORY: attacker },
      releases: { 0: { playerId: 'MALLORY', ...attacker } },
    };
    const fresh = { battleId: 'Z'.repeat(52), battleSecret: 'ff'.repeat(32) as Secret };

    const state = startSharing(planted, fresh);

    expect(state).toMatchObject({ ...fresh, sharing: 'sharing' });
    expect(state.controllers ?? {}).toEqual({});
    expect(state.releases ?? {}).toEqual({});
    expect(state.creatures.some((c) => c.controllerId)).toBe(false);
  });

  it('suspends and resumes on the same Battle ID', () => {
    const sharing = startSharing(notShared, sharedIdentity);
    const suspended = suspendSharing(sharing);
    expect(suspended).toMatchObject({ ...sharedIdentity, sharing: 'suspended' });
    expect(resumeSharing(suspended)).toMatchObject({ ...sharedIdentity, sharing: 'sharing' });
  });

  it('forgets the Battle ID and secret when sharing stops', () => {
    const state = stopSharing(startSharing(notShared, sharedIdentity));
    expect(state.sharing).toBe('notShared');
    expect(state.battleId).toBeUndefined();
    expect(state.battleSecret).toBeUndefined();
    expect(state.ariaAnnouncements).toContain('sharing stopped');
  });
});
