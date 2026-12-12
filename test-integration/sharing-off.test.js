import { screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import DmApp from './page-object-models/dmApp';
import defaultState from '../test/fixtures/battle';

afterEach(() => {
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

  it('shows no Player session link for a Battle that was being shared', async () => {
    global.localStorage.setItem('battle', JSON.stringify({
      ...defaultState,
      shareEnabled: true,
      battleCreated: true,
      battleId: 'some-battle-id',
      sharedTimestamp: Date.now(),
    }));
    new DmApp(); // eslint-disable-line no-new
    await DmApp.assertCreatureVisible('Wellby');
    expect(screen.queryByText(/Player session/)).toBeNull();
  });
});
