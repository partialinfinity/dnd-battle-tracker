import { waitFor } from '@testing-library/react';
import DmApp from './page-object-models/dmApp';
import now from '../src/util/date';
import defaultState from '../test/fixtures/battle';

vi.mock('../src/util/date');

const sharedFields = (sharedTimestamp) => ({
  shareEnabled: true,
  battleCreated: true,
  battleId: 'some-battle-id',
  sharedTimestamp,
});

const savedBattle = () => JSON.parse(globalThis.localStorage.getItem('battle'));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Auto save/load', () => {
  it('saves a battle and loads it when a new session starts', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    dmApp.close();
    new DmApp();
    await DmApp.assertCreatureVisible('goblin');
  });

  it('saves the battle every time it is modified', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    dmApp.close();
    new DmApp();
    await DmApp.assertCreatureVisible('goblin 1');
    await DmApp.assertCreatureVisible('goblin 2');
  });

  it('does not load a battle saved by a previous major version of the application', async () => {
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        shareEnabled: false,
        battleTrackerVersion: '0.1.0',
      }),
    );
    const dmApp = new DmApp();
    await dmApp.assertCreatureListEmpty();
    await DmApp.assertError(
      'Cannot autoload battle. The saved battle was from version 0.1.0 of the battle tracker and is not compatible with the current version',
    );
  });

  it("keeps a shared battle's sharing fields when it is loaded and saved again", async () => {
    const nowMs = Date.now();
    now.mockReturnValue(nowMs);
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        ...sharedFields(nowMs),
      }),
    );
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await DmApp.assertCreatureVisible('goblin');
    expect(savedBattle()).toMatchObject(sharedFields(nowMs));
  });

  it("keeps a shared battle's sharing fields when it is reset", async () => {
    const nowMs = Date.now();
    now.mockReturnValue(nowMs);
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        ...sharedFields(nowMs),
      }),
    );
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Reset battle');
    await dmApp.alert.clickYes();
    // The fixture's two goblins are locked, so they survive the reset.
    await waitFor(() => dmApp.assertCreatureListLength(2));
    expect(savedBattle()).toMatchObject(sharedFields(nowMs));
  });

  it('resets the the saved state when a battle is fully reset', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Reset battle');
    await dmApp.alert.clickYes();
    await dmApp.assertCreatureListEmpty();
    dmApp.close();
    const dmApp2 = new DmApp();
    await dmApp2.assertCreatureListEmpty();
  });

  it('does not reset the the saved state when a battle is reset with locked creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Creature Menu');
    await dmApp.menuTool.lockCreature('goblin');
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Reset battle');
    await dmApp.alert.clickYes();
    dmApp.close();
    new DmApp();
    await DmApp.assertCreatureVisible('goblin');
  });

  it('unshares a battle if it was shared more than 12 hours ago', async () => {
    const nowMs = Date.now();
    now.mockReturnValue(nowMs);
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        ...sharedFields(nowMs - 12 * 60 * 60 * 1000),
      }),
    );
    const dmApp = new DmApp();
    await waitFor(() => dmApp.assertCreatureListLength(3));
    expect(savedBattle()).toMatchObject({
      shareEnabled: false,
      battleCreated: false,
      sharedTimestamp: null,
    });
    expect(savedBattle().battleId).toBeUndefined();
  });

  it('does not save errors', async () => {
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        shareEnabled: false,
        errors: ['An error'],
      }),
    );
    const dmApp = new DmApp();
    dmApp.assertNoErrors();
  });

  it('shows an error if loading a battle fails', async () => {
    vi.spyOn(Storage.prototype, 'getItem');
    globalThis.localStorage.getItem.mockImplementation(() => {
      throw new Error('oops');
    });
    new DmApp();
    await DmApp.assertError('Cannot autoload battle. An unexpected error occured');
  });

  it('shows an error if the loaded battle was invalid', async () => {
    globalThis.localStorage.setItem('battle', 'invalid');
    new DmApp();
    await DmApp.assertError('Cannot autoload battle. An unexpected error occured');
  });

  it('shows an error if saving a battle fails', async () => {
    vi.spyOn(Storage.prototype, 'setItem');
    globalThis.localStorage.setItem.mockImplementation(() => {
      throw new Error('oops');
    });
    new DmApp();
    await DmApp.assertError(
      'An error occurred while autosaving the battle. Autosaving will be disabled until the page is reloaded.',
    );
  });

  it('stops auto-saving after an error', async () => {
    vi.spyOn(Storage.prototype, 'setItem');
    globalThis.localStorage.setItem.mockImplementation(() => {
      throw new Error('oops');
    });
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.createCreatureForm.addCreature('goblin');
    const saves = globalThis.localStorage.setItem.mock.calls.filter((call) => call[0] === 'battle');
    expect(saves).toHaveLength(1);
  });

  it('will warn the user about losing data when they close the app if there was an error saving', async () => {
    vi.spyOn(Storage.prototype, 'setItem');
    globalThis.localStorage.setItem.mockImplementation(() => {
      throw new Error('oops');
    });
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    expect(window.onbeforeunload()).toBe(true);
  });
});
