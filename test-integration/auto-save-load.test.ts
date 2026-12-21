import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DmApp from './page-object-models/dmApp';
import defaultState from '../test/fixtures/battle';

const sharedFields = {
  battleId: '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40',
  battleSecret: '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
  sharing: 'suspended',
};

const savedBattle = () => JSON.parse(globalThis.localStorage.getItem('battle') as string);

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
        battleTrackerVersion: '0.1.0',
        saveFormatVersion: undefined,
      }),
    );
    const dmApp = new DmApp();
    await dmApp.assertCreatureListEmpty();
    await DmApp.assertError(
      'Cannot autoload battle. The saved battle was from version 0.1.0 of the battle tracker and is not compatible with the current version',
    );
  });

  it("keeps a shared battle's sharing fields when it is loaded and saved again", async () => {
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        ...sharedFields,
      }),
    );
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await DmApp.assertCreatureVisible('goblin');
    expect(savedBattle()).toMatchObject(sharedFields);
  });

  it("keeps a shared battle's sharing fields when it is reset", async () => {
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        ...sharedFields,
      }),
    );
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Reset battle');
    await dmApp.alert.clickYes();
    // The fixture's two goblins are locked, so they survive the reset.
    await waitFor(() => dmApp.assertCreatureListLength(2));
    expect(savedBattle()).toMatchObject(sharedFields);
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
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.menuTool.lockCreature('goblin');
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Reset battle');
    await dmApp.alert.clickYes();
    dmApp.close();
    new DmApp();
    await DmApp.assertCreatureVisible('goblin');
  });

  it('does not save errors', async () => {
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        errors: ['An error'],
      }),
    );
    const dmApp = new DmApp();
    dmApp.assertNoErrors();
  });

  it('shows an error if loading a battle fails', async () => {
    vi.spyOn(Storage.prototype, 'getItem');
    vi.mocked(globalThis.localStorage.getItem).mockImplementation(() => {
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

  it('sets aside an autosave of the wrong shape, starts an empty battle, and offers it as a file', async () => {
    const bad = JSON.stringify({ ...defaultState, round: 'one' });
    globalThis.localStorage.setItem('battle', bad);
    const createObjectURL = vi.fn(() => 'blob:set-aside');
    URL.createObjectURL = createObjectURL;
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const dmApp = new DmApp();
    await dmApp.assertCreatureListEmpty();
    await DmApp.assertError('Cannot autoload battle. The saved battle is damaged.');
    expect(globalThis.localStorage.getItem('battle:set-aside')).toBe(bad);

    await userEvent.click(screen.getByRole('button', { name: 'Download the set-aside battle' }));
    expect(click).toHaveBeenCalledOnce();
    const [blob] = createObjectURL.mock.calls[0] as unknown as [Blob];
    expect(await blob.text()).toBe(bad);
  });

  it('shows an error if saving a battle fails', async () => {
    vi.spyOn(Storage.prototype, 'setItem');
    vi.mocked(globalThis.localStorage.setItem).mockImplementation(() => {
      throw new Error('oops');
    });
    new DmApp();
    await DmApp.assertError(
      'An error occurred while autosaving the battle. Autosaving will be disabled until the page is reloaded.',
    );
  });

  it('stops auto-saving after an error', async () => {
    vi.spyOn(Storage.prototype, 'setItem');
    vi.mocked(globalThis.localStorage.setItem).mockImplementation(() => {
      throw new Error('oops');
    });
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.createCreatureForm.addCreature('goblin');
    const saves = vi
      .mocked(globalThis.localStorage.setItem)
      .mock.calls.filter((call) => call[0] === 'battle');
    expect(saves).toHaveLength(1);
  });

  it('will warn the user about losing data when they close the app if there was an error saving', async () => {
    vi.spyOn(Storage.prototype, 'setItem');
    vi.mocked(globalThis.localStorage.setItem).mockImplementation(() => {
      throw new Error('oops');
    });
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    expect(window.onbeforeunload?.(new Event('beforeunload'))).toBe(true);
  });
});
