import { save, load, autoLoad, isSaveLoadSupported } from './SaveManager';
import FileSystem from '../util/fileSystem';
import { getLocalState } from '../util/localStorage';
import now from '../util/date';
import defaultState from '../../test/fixtures/battle';

vi.mock('../util/fileSystem');
vi.mock('../util/localStorage');
vi.mock('../util/date');

const sharedIdentity = {
  battleId: 'QS2WP9G5QWVB',
  battleSecret: '000102030405060708090a0b0c0d0e0f',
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
  now.mockReturnValue(1743339621000);
});

describe('save', () => {
  it('saves the current app state removing aria announcements and errors', () => {
    save(defaultState);
    const { calls } = FileSystem.save.mock;
    expect(calls.length).toBe(1);
    const fileContents = JSON.parse(calls[0][2]);
    const { ariaAnnouncements, errors, ...expectedFileContents } = defaultState;
    expect(fileContents).toEqual(expectedFileContents);
  });

  it('saves the file in JSON format', () => {
    save(defaultState);
    const { calls } = FileSystem.save.mock;
    expect(calls[0][1]).toBe('application/json');
  });

  it('includes the current time in the file name', () => {
    save(defaultState);
    const { calls } = FileSystem.save.mock;
    const fileNameRegex =
      /dnd_battle_tracker_(\d|\d\d)_(\d|\d\d)_\d\d\d\d_(\d|\d\d)_(\d|\d\d)_(\d|\d\d)\.json/g;
    const fileName = calls[0][0];

    expect(fileName.match(fileNameRegex).length).toBe(1);
  });

  it('sets an aria announcement in the app state', () => {
    const expectedState = {
      ...defaultState,
      ariaAnnouncements: ['battle saved'],
    };
    expect(save(defaultState)).toEqual(expectedState);
  });
});

describe('load', () => {
  const file = {
    name: 'fileName',
  };

  it('parses the contents of a file as JSON and adds an aria announcement', async () => {
    const { ariaAnnouncements, ...fileContents } = defaultState;
    FileSystem.load.mockResolvedValue(JSON.stringify(fileContents));

    const loadedFileContents = await load(defaultState, file);

    const { calls } = FileSystem.load.mock;
    expect(calls.length).toBe(1);
    expect(calls[0][0]).toBe(file);
    const expectedFileContents = {
      ...defaultState,
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    };
    expect(loadedFileContents).toEqual(expectedFileContents);
  });

  it('opens a Battle that was being shared Suspended, on the same Battle ID', async () => {
    const { ariaAnnouncements, ...fileContents } = defaultState;
    FileSystem.load.mockResolvedValue(
      JSON.stringify({ ...fileContents, ...sharedIdentity, sharing: 'sharing' }),
    );

    const loaded = await load(defaultState, file);

    expect(loaded).toMatchObject({ ...sharedIdentity, sharing: 'suspended' });
  });

  it('keeps a Suspended Battle Suspended', async () => {
    FileSystem.load.mockResolvedValue(
      JSON.stringify({ ...defaultState, ...sharedIdentity, sharing: 'suspended' }),
    );
    expect(await load(defaultState, file)).toMatchObject({
      ...sharedIdentity,
      sharing: 'suspended',
    });
  });

  it('replaces the sharing of the Battle it loads over', async () => {
    FileSystem.load.mockResolvedValue(JSON.stringify(defaultState));
    const current = { ...defaultState, ...sharedIdentity, sharing: 'sharing' };

    const loaded = await load(current, file);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded.battleSecret).toBeUndefined();
  });

  it('loads a Battle saved by the old sharing as not shared', async () => {
    FileSystem.load.mockResolvedValue(JSON.stringify({ ...defaultState, ...oldSharedFields }));

    const loaded = await load(defaultState, file);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded).not.toHaveProperty('shareEnabled');
    expect(loaded).not.toHaveProperty('battleCreated');
    expect(loaded).not.toHaveProperty('sharedTimestamp');
  });
  it('resets errors on load', async () => {
    const state = {
      ...defaultState,
      errors: ['an error'],
    };
    const { ariaAnnouncements, errors, ...fileContents } = defaultState;
    FileSystem.load.mockResolvedValue(JSON.stringify(fileContents));

    const loadedFileContents = await load(state, file);

    const { calls } = FileSystem.load.mock;
    expect(calls.length).toBe(1);
    expect(calls[0][0]).toBe(file);
    const expectedFileContents = {
      ...defaultState,
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    };
    expect(loadedFileContents).toEqual(expectedFileContents);
  });

  it('sets an error in app state if the loaded battle is from a previous major version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: '0.1.0' };
    FileSystem.load.mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    const expectedState = {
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

    const { ariaAnnouncements, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: '2.0.0' };
    FileSystem.load.mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    const expectedState = {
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

    const { ariaAnnouncements, ...state } = defaultState;
    const fileContents = { ...state, battleTrackerVersion: undefined };
    FileSystem.load.mockResolvedValue(JSON.stringify(fileContents));

    const results = await load(defaultState, file);

    const expectedState = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        'Failed to load battle. The saved battle was from a different version of the battle tracker and is not compatible with the current version, 5.0.0.',
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded file contents are not JSON', async () => {
    expect.assertions(1);

    FileSystem.load.mockResolvedValue('not JSON');

    const results = await load(defaultState, file);

    const expectedState = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: ['Failed to load battle. An unexpected error occured.'],
    };

    expect(results).toEqual(expectedState);
  });
});

describe('autoLoad', () => {
  it('gets the auto saved battle as JSON and adds an aria announcement', async () => {
    const { ariaAnnouncements, ...autoSave } = defaultState;
    getLocalState.mockReturnValue(JSON.stringify(autoSave));

    const loadedBattle = await autoLoad(defaultState);

    const expectedBattle = {
      ...defaultState,
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    };
    expect(loadedBattle).toEqual(expectedBattle);
  });

  it('keeps a shared Battle sharing on the same Battle ID after a reload', async () => {
    getLocalState.mockReturnValue(
      JSON.stringify({ ...defaultState, ...sharedIdentity, sharing: 'sharing' }),
    );
    expect(await autoLoad(defaultState)).toMatchObject({ ...sharedIdentity, sharing: 'sharing' });
  });

  it('keeps a Suspended Battle Suspended after a reload', async () => {
    getLocalState.mockReturnValue(
      JSON.stringify({ ...defaultState, ...sharedIdentity, sharing: 'suspended' }),
    );
    expect(await autoLoad(defaultState)).toMatchObject({ ...sharedIdentity, sharing: 'suspended' });
  });

  it('autoloads a Battle saved by the old sharing as not shared', async () => {
    getLocalState.mockReturnValue(JSON.stringify({ ...defaultState, ...oldSharedFields }));

    const loaded = await autoLoad(defaultState);

    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
    expect(loaded).not.toHaveProperty('shareEnabled');
    expect(loaded).not.toHaveProperty('battleCreated');
    expect(loaded).not.toHaveProperty('sharedTimestamp');
  });

  it('does not share a Battle whose Battle ID does not match a secret', async () => {
    getLocalState.mockReturnValue(
      JSON.stringify({ ...defaultState, battleId: 'QS2WP9G5QWVB', sharing: 'sharing' }),
    );
    const loaded = await autoLoad(defaultState);
    expect(loaded.sharing).toBe('notShared');
    expect(loaded.battleId).toBeUndefined();
  });
  it('resets errors on load', async () => {
    const state = {
      ...defaultState,
      errors: ['an error'],
    };
    const { ariaAnnouncements, errors, ...autoSave } = defaultState;
    getLocalState.mockReturnValue(JSON.stringify(autoSave));

    const loadedFileContents = await autoLoad(state);

    const expectedFileContents = {
      ...defaultState,
      loaded: true,
      ariaAnnouncements: ['battle loaded'],
    };
    expect(loadedFileContents).toEqual(expectedFileContents);
  });

  it('sets an error in app state if the loaded battle is from a previous major version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, ...state } = defaultState;
    const autoSave = { ...state, battleTrackerVersion: '0.1.0' };
    getLocalState.mockReturnValue(JSON.stringify(autoSave));

    const results = await autoLoad(defaultState);

    const expectedState = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        'Cannot autoload battle. The saved battle was from version 0.1.0 of the battle tracker and is not compatible with the current version, 5.0.0.',
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded battle is from a subsequent major version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, ...state } = defaultState;
    const autoSave = { ...state, battleTrackerVersion: '2.0.0' };
    getLocalState.mockReturnValue(JSON.stringify(autoSave));

    const results = await autoLoad(defaultState);

    const expectedState = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        'Cannot autoload battle. The saved battle was from version 2.0.0 of the battle tracker and is not compatible with the current version, 5.0.0.',
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded battle is from an unknown version', async () => {
    expect.assertions(1);

    const { ariaAnnouncements, ...state } = defaultState;
    const autoSave = { ...state, battleTrackerVersion: undefined };
    getLocalState.mockReturnValue(JSON.stringify(autoSave));

    const results = await autoLoad(defaultState);

    const expectedState = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: [
        'Cannot autoload battle. The saved battle was from a different version of the battle tracker and is not compatible with the current version, 5.0.0.',
      ],
    };

    expect(results).toEqual(expectedState);
  });

  it('sets an error in app state if the loaded file contents are not JSON', async () => {
    expect.assertions(1);

    getLocalState.mockReturnValue('invalid');
    const results = await autoLoad(defaultState);

    const expectedState = {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors: ['Cannot autoload battle. An unexpected error occured.'],
    };

    expect(results).toEqual(expectedState);
  });
});

describe('isSaveLoadSupported', () => {
  it('returns true if saving a file is supported', () => {
    FileSystem.isSaveSupported.mockReturnValue(true);
    expect(isSaveLoadSupported()).toBe(true);
  });

  it('returns false if saving a file is not supported', () => {
    FileSystem.isSaveSupported.mockReturnValue(false);
    expect(isSaveLoadSupported()).toBe(false);
  });
});
