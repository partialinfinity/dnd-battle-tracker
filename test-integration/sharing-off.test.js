import { screen } from '@testing-library/react';
import DmApp from './page-object-models/dmApp';
import defaultState from '../test/fixtures/battle';

afterEach(() => {
  vi.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

describe('While sharing is off', () => {
  it('opens the Dungeon Master app from an old Player session link', async () => {
    window.history.pushState({}, '', '/?battle=some-battle-id');
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await DmApp.assertCreatureVisible('goblin');
  });

  it('offers no sharing in the Battle Menu', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItemNotVisible('Share battle');
    await dmApp.battleMenu.assertMenuItemNotVisible('Unshare battle');
    await dmApp.battleMenu.assertMenuItemsLength(4);
  });

  it('says nothing about sharing in the hosted app', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItemNotVisible(/Sharing is available/);
  });

  it('points to the hosted app for sharing in the Offline Download', async () => {
    vi.stubGlobal('__OFFLINE__', true);
    vi.spyOn(window, 'open').mockImplementation(() => null);
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Sharing is available at dnd-battle-tracker.example');
    expect(window.open).toHaveBeenCalledWith(
      'https://dnd-battle-tracker.example',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('shows no Player session link for a Battle that was being shared', async () => {
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        shareEnabled: true,
        battleCreated: true,
        battleId: 'some-battle-id',
        sharedTimestamp: Date.now(),
      }),
    );
    new DmApp();
    await DmApp.assertCreatureVisible('Wellby');
    expect(screen.queryByText(/Player session/)).toBeNull();
  });
});
