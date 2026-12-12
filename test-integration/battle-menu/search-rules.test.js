import '@testing-library/jest-dom';
import DmApp from '../page-object-models/dmApp';

describe('Search rules - DM', () => {
  test('closes the Battle Menu', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Search rules');
    await dmApp.battleMenu.assertClosed();
  });

  test('opens the rules search panel', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Search rules');
    await dmApp.rulesSearchBar.assertOpen();
  });

  test('closes the rules search panel', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Search rules');
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Close search');
    await dmApp.rulesSearchBar.assertClosed();
  });

  test('allows D&D Beyond to be searched', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Search rules');
    await dmApp.rulesSearchBar.enterText('mounted combat');
    await dmApp.rulesSearchBar.assertSearch('mounted%20combat');
  });
});
