import { getByRole, screen } from '@testing-library/react';
import { OFFLINE_NAME } from '../src/components/page/sharing/ShareControl';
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
    await dmApp.battleMenu.assertMenuItemNotVisible(/sharing/i);
    await dmApp.battleMenu.assertMenuItemsLength(4);
  });

  it('has no Share button in the hosted app', async () => {
    const dmApp = new DmApp();
    await dmApp.assertCreatureListEmpty();
    expect(screen.queryByRole('button', { name: /^Shar/ })).toBeNull();
  });

  it('says nothing about sharing in the hosted app', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItemNotVisible(/Sharing is available/);
  });

  it('points to the hosted app for sharing in the Offline Download', async () => {
    vi.stubGlobal('__OFFLINE__', true);
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItemNotVisible(/sharing/i);
    await dmApp.user.click(await screen.findByRole('button', { name: OFFLINE_NAME }));
    const dialog = await screen.findByRole('dialog', { name: 'Share with Players' });
    expect(dialog).toHaveTextContent("The Offline Download can't share a Battle");
    expect(getByRole(dialog, 'link', { name: 'dnd-battle-tracker.example' })).toHaveAttribute(
      'href',
      'https://dnd-battle-tracker.example',
    );
  });

  it('shows no Player session link for a Battle that was being shared', async () => {
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        battleId: '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40',
        battleSecret: '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
        sharing: 'sharing',
      }),
    );
    new DmApp();
    await DmApp.assertCreatureVisible('Wellby');
    expect(screen.queryByText(/Player session/)).toBeNull();
  });
});
