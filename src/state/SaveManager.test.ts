import type { Secret } from '../sharing/secret';
import type { Battle, SetAsideError } from '../domain/types';
import { save, load, autoLoad, isSaveLoadSupported } from './SaveManager';
import FileSystem from '../util/fileSystem';
import {
  clearSetAside,
  getLocalState,
  getSetAsideReason,
  getSetAsideState,
  setAside as keepSetAside,
  setAsideLocalState,
  type SetAsideReason,
} from '../util/localStorage';
import {
  MAX_CREATURES,
  MAX_CREATURE_NAME_LENGTH,
  MAX_NOTES,
  MAX_NOTE_LENGTH,
} from '../domain/limits';
import now from '../util/date';
import defaultState from '../../test/fixtures/battle';

vi.mock('../util/fileSystem');
vi.mock('../util/localStorage');
vi.mock('../util/date');

const sharedIdentity = {
  battleId: '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40',
  battleSecret: '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f' as Secret,
};

// What the AppSync-era sharing saved in a Battle.
const oldSharedFields = {
  shareEnabled: true,
  battleCreated: true,
  battleId: 'V1StGXR8_Z5',
  sharedTimestamp: 1743339621000,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(now).mockReturnValue(1743339621000);
});

describe('save', () => {
  it('saves the current app state removing aria announcements and errors', () => {
    save(defaultState);
    const { calls } = vi.mocked(FileSystem.save).mock;
    expect(calls.length).toBe(1);
    const fileContents = JSON.parse(calls[0][2]);
    const { ariaAnnouncements, errors, ...expectedFileContents } = defaultState;
    expect(fileContents).toEqual(expectedFileContents);
  });

  it('saves the file in JSON format', () => {
    save(defaultState);
    const { calls } = vi.mocked(FileSystem.save).mock;
    expect(calls[0][1]).toBe('application/json');
  });

  it('includes the current time in the file name', () => {
    save(defaultState);
    const { calls } = vi.mocked(FileSystem.save).mock;
    const fileNameRegex =
      /dnd_battle_tracker_(\d|\d\d)_(\d|\d\d)_\d\d\d\d_(\d|\d\d)_(\d|\d\d)_(\d|\d\d)\.json/g;
    const fileName = calls[0][0];

    expect(fileName.match(fileNameRegex)?.length).toBe(1);
  });

  it('sets an aria announcement in the app state', () => {
    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['battle saved'],
    };
    expect(save(defaultState)).toEqual(expectedState);
  });
});

describe('load', () => {
  // FileSystem.load is mocked, so only the name is read.
  const file = {
    name: 'fileName',
  } as File;

  it('parses the contents of a file as JSON and adds an aria announcement', async () => {
    const { ariaAnnouncements, ...fileContents } = defaultState;
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const loadedFileContents = await load(defaultState, file);

    const { calls } = vi.mocked(FileSystem.load).mock;
    expect(calls.length).toBe(1);
    expect(calls[0][0]).toBe(file);
    const expectedFileContents: Battle = {
      ...defaultState,
      controllers: {},
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    };
    expect(loadedFileContents).toEqual(expectedFileContents);
  });

  // A file handed over by someone else could carry their secret and Control,
  // waiting for the Dungeon Master to press Start Sharing (ADR 0007).
  it("drops a crafted file's Battle ID, secret and Control, and loads it not shared", async () => {
    const [shown, hidden] = defaultState.creatures;
    const attacker = { displayName: 'Mallory', highWaterMark: 0 };
    vi.mocked(FileSystem.load).mockResolvedValue(
      JSON.stringify({
        ...defaultState,
        ...sharedIdentity,
        sharing: 'notShared',
        creatures: [
          { ...shown, controllerId: 'MALLORY' },
          { ...hidden, controllerId: 'MALLORY' },
        ],
        controllers: { MALLORY: attacker },
        releases: { 0: { playerId: 'MALLORY', ...attacker } },
      }),
    );

    const loaded = await load(defaultState, file);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded.battleSecret).toBeUndefined();
    expect(loaded.controllers ?? {}).toEqual({});
    expect(loaded.releases ?? {}).toEqual({});
    expect(loaded.creatures.map((creature) => creature.controllerId ?? null)).toEqual([null, null]);
  });

  it.each([
    ['while sharing', 'sharing'],
    ['Suspended', 'suspended'],
  ])('loads a Battle saved %s as not shared, without its Battle ID', async (_saved, sharing) => {
    vi.mocked(FileSystem.load).mockResolvedValue(
      JSON.stringify({ ...defaultState, ...sharedIdentity, sharing }),
    );

    const loaded = await load(defaultState, file);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded.battleSecret).toBeUndefined();
  });

  it('replaces the sharing of the Battle it loads over', async () => {
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(defaultState));
    const current: Battle = { ...defaultState, ...sharedIdentity, sharing: 'sharing' };

    const loaded = await load(current, file);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded.battleSecret).toBeUndefined();
  });

  it('loads a Battle saved by the old sharing as not shared', async () => {
    vi.mocked(FileSystem.load).mockResolvedValue(
      JSON.stringify({ ...defaultState, ...oldSharedFields }),
    );

    const loaded = await load(defaultState, file);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded).not.toHaveProperty('shareEnabled');
    expect(loaded).not.toHaveProperty('battleCreated');
    expect(loaded).not.toHaveProperty('sharedTimestamp');
  });
  it('resets errors on load', async () => {
    const state: Battle = {
      ...defaultState,
      errors: ['an error'],
    };
    const { ariaAnnouncements, errors, ...fileContents } = defaultState;
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const loadedFileContents = await load(state, file);

    const { calls } = vi.mocked(FileSystem.load).mock;
    expect(calls.length).toBe(1);
    expect(calls[0][0]).toBe(file);
    const expectedFileContents: Battle = {
      ...defaultState,
      controllers: {},
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    };
    expect(loadedFileContents).toEqual(expectedFileContents);
  });

  it('sets an error in app state if the loaded battle is from a previous major version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, saveFormatVersion, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: '0.1.0' };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        'Failed to load battle. The saved battle was from version 0.1.0 of the battle tracker and is not compatible with the current version, 5.0.0.',
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded battle is from a subsequent major version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, saveFormatVersion, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: '2.0.0' };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        'Failed to load battle. The saved battle was from version 2.0.0 of the battle tracker and is not compatible with the current version, 5.0.0.',
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded battle is from an unknown version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, saveFormatVersion, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: undefined };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        'Failed to load battle. The saved battle was from a different version of the battle tracker and is not compatible with the current version, 5.0.0.',
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('loads a battle saved before the save format version by its major version', async () => {
    const { ariaAnnouncements, saveFormatVersion, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: '5.127.4' };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    expect(results).toEqual({
      ...defaultState,
      controllers: {},
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    });
  });

  it('loads a battle with the same save format whatever version of the battle tracker saved it', async () => {
    const { ariaAnnouncements, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: '2026.12.14-1+a1b2c3d' };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    expect(results.errors).toEqual([]);
    expect(results.loaded).toBe(true);
  });

  it('records the current battle tracker version and save format on the loaded battle', async () => {
    const { ariaAnnouncements, saveFormatVersion, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: '5.127.4' };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    expect(results.battleTrackerVersion).toBe('5.0.0');
    expect(results.saveFormatVersion).toBe(6);
  });

  it('sets an error in app state if the loaded battle has a different save format', async () => {
    const { ariaAnnouncements, ...state } = defaultState;
    const fileContents = {
      ...state,
      battleTrackerVersion: '2027.01.05-1+a1b2c3d',
      saveFormatVersion: 7,
    };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    expect(results).toEqual({
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        'Failed to load battle. The saved battle was from version 2027.01.05-1+a1b2c3d of the battle tracker and is not compatible with the current version, 5.0.0.',
      ],
    });
  });

  it('sets an error in app state if the loaded file contents are not JSON', async () => {
    expect.assertions(1);

    vi.mocked(FileSystem.load).mockResolvedValue('not JSON');

    const results = await load(defaultState, file);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: ['Failed to load battle. The file is damaged, or is not a Battle file.'],
    };

    expect(results).toEqual(expectedState);
  });
});

const setAside = (problem: string): SetAsideError => ({
  type: 'SetAsideError',
  message: `Cannot autoload battle. ${problem} It has been set aside, so a new battle has started.`,
});

describe('autoLoad', () => {
  it('gets the auto saved battle as JSON and adds an aria announcement', async () => {
    const { ariaAnnouncements, ...autoSave } = defaultState;
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify(autoSave));

    const loadedBattle = await autoLoad(defaultState);

    const expectedBattle: Battle = {
      ...defaultState,
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    };
    expect(loadedBattle).toEqual(expectedBattle);
  });

  it('keeps a shared Battle sharing on the same Battle ID after a reload', async () => {
    vi.mocked(getLocalState).mockReturnValue(
      JSON.stringify({ ...defaultState, ...sharedIdentity, sharing: 'sharing' }),
    );
    expect(await autoLoad(defaultState)).toMatchObject({ ...sharedIdentity, sharing: 'sharing' });
  });

  it('keeps a Suspended Battle Suspended after a reload', async () => {
    vi.mocked(getLocalState).mockReturnValue(
      JSON.stringify({ ...defaultState, ...sharedIdentity, sharing: 'suspended' }),
    );
    expect(await autoLoad(defaultState)).toMatchObject({ ...sharedIdentity, sharing: 'suspended' });
  });

  it('autoloads a Battle saved by the old sharing as not shared', async () => {
    vi.mocked(getLocalState).mockReturnValue(
      JSON.stringify({ ...defaultState, ...oldSharedFields }),
    );

    const loaded = await autoLoad(defaultState);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded).not.toHaveProperty('shareEnabled');
    expect(loaded).not.toHaveProperty('battleCreated');
    expect(loaded).not.toHaveProperty('sharedTimestamp');
  });

  it('does not share a Battle whose Battle ID does not match a secret', async () => {
    vi.mocked(getLocalState).mockReturnValue(
      JSON.stringify({
        ...defaultState,
        battleId: '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40',
        sharing: 'sharing',
      }),
    );
    const loaded = await autoLoad(defaultState);
    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
  });

  // Before ADR 0003: a 128-bit secret and a 60-bit Battle ID. Sharing it
  // again gives it a new 256-bit secret, and so a new link.
  it('drops a Battle ID and secret from before end-to-end encryption', async () => {
    vi.mocked(getLocalState).mockReturnValue(
      JSON.stringify({
        ...defaultState,
        battleId: 'QS2WP9G5QWVB',
        battleSecret: '000102030405060708090a0b0c0d0e0f',
        sharing: 'suspended',
      }),
    );

    const loaded = await autoLoad(defaultState);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded.battleSecret).toBeUndefined();
  });

  it('resets errors on load', async () => {
    const state: Battle = {
      ...defaultState,
      errors: ['an error'],
    };
    const { ariaAnnouncements, errors, ...autoSave } = defaultState;
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify(autoSave));

    const loadedFileContents = await autoLoad(state);

    const expectedFileContents: Battle = {
      ...defaultState,
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    };
    expect(loadedFileContents).toEqual(expectedFileContents);
  });

  it('sets an error in app state if the loaded battle is from a previous major version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, saveFormatVersion, ...state } = defaultState;
    const autoSave = { ...state, battleTrackerVersion: '0.1.0' };
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify(autoSave));

    const results = await autoLoad(defaultState);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        setAside(
          'The saved battle was from version 0.1.0 of the battle tracker and is not compatible with the current version, 5.0.0.',
        ),
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded battle is from a subsequent major version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, saveFormatVersion, ...state } = defaultState;
    const autoSave = { ...state, battleTrackerVersion: '2.0.0' };
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify(autoSave));

    const results = await autoLoad(defaultState);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        setAside(
          'The saved battle was from version 2.0.0 of the battle tracker and is not compatible with the current version, 5.0.0.',
        ),
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded battle is from an unknown version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, saveFormatVersion, ...state } = defaultState;
    const autoSave = { ...state, battleTrackerVersion: undefined };
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify(autoSave));

    const results = await autoLoad(defaultState);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        setAside(
          'The saved battle was from a different version of the battle tracker and is not compatible with the current version, 5.0.0.',
        ),
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded file contents are not JSON', async () => {
    expect.assertions(1);

    vi.mocked(getLocalState).mockReturnValue('invalid');
    const results = await autoLoad(defaultState);

    const expectedState: Battle = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [setAside('An unexpected error occured.')],
    };

    expect(results).toEqual(expectedState);
  });
});

describe('isSaveLoadSupported', () => {
  it('returns true if saving a file is supported', () => {
    vi.mocked(FileSystem.isSaveSupported).mockReturnValue(true);
    expect(isSaveLoadSupported()).toBe(true);
  });

  it('returns false if saving a file is not supported', () => {
    vi.mocked(FileSystem.isSaveSupported).mockReturnValue(false);
    expect(isSaveLoadSupported()).toBe(false);
  });
});

describe('Alias in a save', () => {
  it('keeps an Alias through a save and load', async () => {
    const creatures = defaultState.creatures.map((creature, i) =>
      i === 0 ? { ...creature, alias: 'Glowing shape' } : creature,
    );
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify({ ...defaultState, creatures }));
    const loaded = await autoLoad(defaultState);
    expect(loaded.creatures[0].alias).toBe('Glowing shape');
  });

  it('loads an old save, from before Aliases, with none', async () => {
    const creatures = defaultState.creatures.map(({ alias, ...creature }) => creature);
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify({ ...defaultState, creatures }));
    const loaded = await autoLoad(defaultState);
    expect(loaded.creatures.every(({ alias }) => !alias)).toBe(true);
    expect(loaded.creatures).toHaveLength(defaultState.creatures.length);
  });
});

describe('Removals in a save', () => {
  it('loads none: their Undo line is gone with the page', async () => {
    const removals = [
      { creatureId: 0, spellId: 0, index: 0, entry: { id: 0, name: 'Light', usedAs: 'atWill' } },
    ];
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify({ ...defaultState, removals }));
    const loaded = await autoLoad(defaultState);
    expect(loaded.removals).toBeUndefined();
  });
});

// What older builds saved past this build's limits loads, fitted (ADR 0012).
describe('A save from an older build', () => {
  const stored = (battle: object) => JSON.stringify({ ...defaultState, ...battle });
  const autoLoadStored = (battle: object) => {
    vi.mocked(getLocalState).mockReturnValue(stored(battle));
    return autoLoad(defaultState);
  };
  const loadFile = (battle: object) => {
    vi.mocked(FileSystem.load).mockResolvedValue(stored(battle));
    return load(defaultState, new Blob());
  };
  const creature = (id: number, fields: object = {}) => ({
    ...defaultState.creatures[0],
    id,
    name: `Creature ${id}`,
    ...fields,
  });
  const note = (id: number, text = 'note') => ({
    text,
    appliedAtRound: 0,
    appliedAtSeconds: 0,
    id,
  });
  const shortenedNotice = expect.objectContaining({
    type: 'SetAsideError',
    message: expect.stringMatching(/^Battle loaded, shortened to fit\./),
  });

  describe('with an Armor Class kept as text, until #283', () => {
    const textArmorClass = creature(0, { armorClass: '20' });

    it('autoloads it as a number, with nothing set aside', async () => {
      const loaded = await autoLoadStored({ creatures: [textArmorClass] });
      expect(loaded.errors).toEqual([]);
      expect(loaded.creatures[0].armorClass).toBe(20);
      expect(keepSetAside).not.toHaveBeenCalled();
    });

    it('loads it from a file as a number', async () => {
      const loaded = await loadFile({ creatures: [textArmorClass] });
      expect(loaded.errors).toEqual([]);
      expect(loaded.creatures[0].armorClass).toBe(20);
    });

    it('autoloads it from save format 5 as a number', async () => {
      const { spellsAndAbilities: _s, entryIdCount: _e, ...version5 } = textArmorClass;
      const loaded = await autoLoadStored({ saveFormatVersion: 5, creatures: [version5] });
      expect(loaded.errors).toEqual([]);
      expect(loaded.creatures[0].armorClass).toBe(20);
    });

    it('has none for text that is not one', async () => {
      const loaded = await autoLoadStored({ creatures: [creature(0, { armorClass: '' })] });
      expect(loaded.errors).toEqual([]);
      expect(loaded.creatures[0].armorClass).toBeNull();
    });

    it('keeps a shared Battle sharing on its own link', async () => {
      const loaded = await autoLoadStored({
        ...sharedIdentity,
        sharing: 'sharing',
        creatures: [textArmorClass],
      });
      expect(loaded.errors).toEqual([]);
      expect(loaded).toMatchObject({ ...sharedIdentity, sharing: 'sharing' });
    });
  });

  describe('holding more than this build keeps, until #259', () => {
    const tooMuch = {
      creatures: [
        creature(0, {
          name: 'N'.repeat(120),
          alias: 'A'.repeat(120),
          notes: [note(0, 'x'.repeat(1500)), ...Array.from({ length: 59 }, (_, i) => note(i + 1))],
        }),
      ],
    };

    it('autoloads cut to fit', async () => {
      const [fitted] = (await autoLoadStored(tooMuch)).creatures;
      expect(fitted.name).toBe('N'.repeat(MAX_CREATURE_NAME_LENGTH));
      expect(fitted.alias).toBe('A'.repeat(MAX_CREATURE_NAME_LENGTH));
      expect(fitted.notes).toHaveLength(MAX_NOTES);
      expect(fitted.notes[0].text).toHaveLength(MAX_NOTE_LENGTH);
    });

    it('sets the autosave as it was aside, and offers it as a file', async () => {
      const loaded = await autoLoadStored(tooMuch);
      expect(keepSetAside).toHaveBeenCalledWith(stored(tooMuch), 'shortened');
      expect(loaded.errors).toEqual([shortenedNotice]);
    });

    it('loads a file cut to fit, saying the file is unchanged', async () => {
      const loaded = await loadFile(tooMuch);
      expect(loaded.creatures[0].notes).toHaveLength(MAX_NOTES);
      expect(loaded.errors).toEqual([expect.stringMatching(/The file is unchanged\.$/)]);
      expect(keepSetAside).not.toHaveBeenCalled();
    });
  });

  describe('holding more than 50 Creatures, until #259', () => {
    const creatures = Array.from({ length: MAX_CREATURES + 5 }, (_, id) => creature(id));
    const ids = (loaded: Battle) => loaded.creatures.map(({ id }) => id);

    it('autoloads without the last in the initiative order', async () => {
      const loaded = await autoLoadStored({ creatures, activeCreature: null, turns: [] });
      expect(ids(loaded)).toEqual(creatures.slice(0, MAX_CREATURES).map(({ id }) => id));
      expect(loaded.errors).toEqual([shortenedNotice]);
    });

    it('keeps the Creature whose turn it is, and its turn', async () => {
      const last = MAX_CREATURES + 4;
      const loaded = await autoLoadStored({
        creatures,
        round: 2,
        activeCreature: last,
        turn: last,
        turns: [0, 52, last],
        focusedCreature: last,
      });
      expect(ids(loaded)).toHaveLength(MAX_CREATURES);
      expect(loaded.creatures[loaded.activeCreature!].id).toBe(last);
      expect(loaded.turns).toEqual([0, last]);
      expect(loaded.focusedCreature).toBeNull();
    });

    it('refuses a save past what any build kept', async () => {
      const loaded = await autoLoadStored({
        creatures: Array.from({ length: 1001 }, (_, id) => creature(id)),
      });
      expect(loaded.creatures).toEqual(defaultState.creatures);
      expect(setAsideLocalState).toHaveBeenCalledWith('refused');
    });
  });
});

// A Set-aside Battle that failed its check comes back once a release reads it,
// while the empty Battle that replaced it is still empty (ADR 0012).
describe('A Set-aside Battle', () => {
  const sharedBattle = { ...defaultState, ...sharedIdentity, sharing: 'sharing' };
  const emptyBattle = JSON.stringify({ ...defaultState, creatures: [], activeCreature: null });
  const withSetAside = (setAsideBattle: object, reason: SetAsideReason | null = null) => {
    vi.mocked(getSetAsideState).mockReturnValue(JSON.stringify(setAsideBattle));
    vi.mocked(getSetAsideReason).mockReturnValue(reason);
  };

  it.each([null, 'refused'] as const)(
    'set aside with reason %j comes back on a reload, sharing on its own link',
    (reason) => {
      vi.mocked(getLocalState).mockReturnValue(emptyBattle);
      withSetAside(sharedBattle, reason);
      const loaded = autoLoad(defaultState);
      expect(loaded.creatures).toEqual(defaultState.creatures);
      expect(loaded).toMatchObject({ ...sharedIdentity, sharing: 'sharing' });
      expect(loaded.errors).toEqual([]);
      expect(clearSetAside).toHaveBeenCalled();
    },
  );

  it('comes back when there is no autosave at all', () => {
    withSetAside(sharedBattle);
    expect(autoLoad(defaultState).creatures).toEqual(defaultState.creatures);
  });

  it.each(['crashed', 'shortened'] as const)('stays aside when it %s', (reason) => {
    vi.mocked(getLocalState).mockReturnValue(emptyBattle);
    withSetAside(sharedBattle, reason);
    expect(autoLoad(defaultState).creatures).toEqual([]);
    expect(clearSetAside).not.toHaveBeenCalled();
  });

  it('stays aside once a Creature is added to the Battle that replaced it', () => {
    const goblin = defaultState.creatures[1];
    vi.mocked(getLocalState).mockReturnValue(stored({ creatures: [goblin], activeCreature: null }));
    withSetAside(sharedBattle);
    expect(autoLoad(defaultState).creatures).toEqual([goblin]);
    expect(clearSetAside).not.toHaveBeenCalled();
  });

  it('stays aside, with no error, while it still fails its check', () => {
    vi.mocked(getLocalState).mockReturnValue(emptyBattle);
    withSetAside({ ...defaultState, round: 'one' });
    const loaded = autoLoad(defaultState);
    expect(loaded.creatures).toEqual([]);
    expect(loaded.errors).toEqual([]);
    expect(clearSetAside).not.toHaveBeenCalled();
  });

  const stored = (battle: object) => JSON.stringify({ ...defaultState, ...battle });
});

describe('A save from save format 5', () => {
  const caster = {
    ...defaultState.creatures[0],
    totalSpellSlots: { '1st': 3, '3rd': 2 },
    usedSpellSlots: { '1st': 1 },
    spells: {
      fireball: { label: 'Fireball', total: 2, used: 1 },
      light: { label: 'Light' },
    },
  };

  async function autoLoadVersion5(creature: object) {
    const { spellsAndAbilities, entryIdCount, ...rest } = defaultState.creatures[0];
    const old = { ...defaultState, saveFormatVersion: 5, creatures: [{ ...rest, ...creature }] };
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify(old));
    return autoLoad(defaultState);
  }

  it('loads as save format 6', async () => {
    const loaded = await autoLoadVersion5(caster);
    expect(loaded.errors).toEqual([]);
    expect(loaded.saveFormatVersion).toBe(6);
  });

  it('makes a spell with a per-day count a per-day Limited Use', async () => {
    const [creature] = (await autoLoadVersion5(caster)).creatures;
    expect(creature.spellsAndAbilities?.[0]).toEqual({
      id: 1,
      name: 'Fireball',
      usedAs: 'limitedUse',
      limit: { type: 'perDay' },
      total: 2,
      used: 1,
      spells: [{ id: 0, name: 'Fireball' }],
    });
  });

  it('makes a spell without a count a slot spell when the Creature has spell slots', async () => {
    const [creature] = (await autoLoadVersion5(caster)).creatures;
    expect(creature.spellsAndAbilities?.[1]).toEqual({ id: 2, name: 'Light', usedAs: 'slots' });
  });

  it('makes a spell without a count at will when the Creature has no spell slots', async () => {
    const [creature] = (
      await autoLoadVersion5({ ...caster, totalSpellSlots: { '1st': 0 }, usedSpellSlots: null })
    ).creatures;
    expect(creature.spellsAndAbilities?.[1]).toEqual({ id: 2, name: 'Light', usedAs: 'atWill' });
  });

  it('keeps the spell slots, and gives the next spell or ability a new id', async () => {
    const [creature] = (await autoLoadVersion5(caster)).creatures;
    expect(creature).toMatchObject({
      totalSpellSlots: { '1st': 3, '3rd': 2 },
      usedSpellSlots: { '1st': 1 },
      entryIdCount: 3,
    });
    expect(creature).not.toHaveProperty('spells');
  });

  it('caps a count at 9, and its uses at the count', async () => {
    const spells = { blink: { label: 'Blink', total: 12, used: 12 } };
    const [creature] = (await autoLoadVersion5({ ...caster, spells })).creatures;
    expect(creature.spellsAndAbilities?.[0]).toMatchObject({ total: 9, used: 9 });
  });

  it('loads a Creature without spells with none', async () => {
    const [creature] = (await autoLoadVersion5({})).creatures;
    expect(creature).toMatchObject({ spellsAndAbilities: [], entryIdCount: 0 });
  });

  it('converts a file as it loads, too', async () => {
    const { spellsAndAbilities, entryIdCount, ...rest } = defaultState.creatures[0];
    const old = { ...defaultState, saveFormatVersion: 5, creatures: [{ ...rest, ...caster }] };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(old));
    const [creature] = (await load(defaultState, new Blob())).creatures;
    expect(creature.spellsAndAbilities).toHaveLength(2);
  });
});

describe('A Battle that fails its check', () => {
  const badBattle = { ...defaultState, round: 'one' };

  it('is refused as a file, and the open Battle is kept', async () => {
    const open = { ...defaultState, round: 4 };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(badBattle));
    const results = await load(open, new Blob());
    expect(results).toEqual({
      ...open,
      ariaAnnouncements: ['failed to load battle'],
      errors: ['Failed to load battle. The file is damaged, or is not a Battle file.'],
    });
  });

  it('is refused as a file with a count past its bound', async () => {
    const creatures = [{ ...defaultState.creatures[0], totalSpellSlots: { '1st': 99 } }];
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify({ ...defaultState, creatures }));
    const results = await load(defaultState, new Blob());
    expect(results.creatures).toBe(defaultState.creatures);
    expect(results.errors).toHaveLength(1);
  });

  it('is set aside as the autosave, and an empty Battle starts', async () => {
    vi.mocked(setAsideLocalState).mockClear();
    vi.mocked(getLocalState).mockReturnValue(JSON.stringify(badBattle));
    const empty = { ...defaultState, creatures: [] };
    const results = await autoLoad(empty);
    expect(setAsideLocalState).toHaveBeenCalledOnce();
    expect(results).toEqual({
      ...empty,
      ariaAnnouncements: ['failed to load battle'],
      errors: [setAside('The saved battle is damaged.')],
    });
  });

  it('is set aside as an autosave that is not JSON', async () => {
    vi.mocked(setAsideLocalState).mockClear();
    vi.mocked(getLocalState).mockReturnValue('{');
    await autoLoad(defaultState);
    expect(setAsideLocalState).toHaveBeenCalledOnce();
  });

  it('is not set aside when there is no autosave', async () => {
    vi.mocked(setAsideLocalState).mockClear();
    vi.mocked(getLocalState).mockReturnValue(null);
    expect((await autoLoad(defaultState)).errors).toEqual([]);
    expect(setAsideLocalState).not.toHaveBeenCalled();
  });
});

describe('What a Battle file holds', () => {
  it('leaves out what is kept only for the screen', () => {
    vi.mocked(FileSystem.save).mockClear();
    save({
      ...defaultState,
      ariaAnnouncements: ['x'],
      errors: ['y'],
      loaded: true,
      autoSaveError: true,
      removals: [],
    });
    const written = JSON.parse(vi.mocked(FileSystem.save).mock.calls[0][2]);
    for (const field of ['ariaAnnouncements', 'errors', 'loaded', 'autoSaveError', 'removals']) {
      expect(written).not.toHaveProperty(field);
    }
  });
});

describe('A format 5 file from before Creatures were Shown to Players', () => {
  it('keeps who is shown, and whose hit points', async () => {
    const { shownToPlayers, hitPointsShownToPlayers, spellsAndAbilities, entryIdCount, ...old } =
      defaultState.creatures[0];
    const file = {
      ...defaultState,
      saveFormatVersion: 5,
      creatures: [{ ...old, shared: false, hitPointsShared: true }],
    };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(file));
    const [creature] = (await load(defaultState, new Blob())).creatures;
    expect(creature).toMatchObject({ shownToPlayers: false, hitPointsShownToPlayers: true });
    expect(creature).not.toHaveProperty('shared');
  });
});
