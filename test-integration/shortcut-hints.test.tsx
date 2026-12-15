import { screen } from '@testing-library/react';
import DmApp from './page-object-models/dmApp';

afterEach(() => {
  vi.restoreAllMocks();
});

const control = (name: string) => screen.findByRole('button', { name });

describe('Keyboard shortcut hints', () => {
  test('are on the controls a shortcut works', async () => {
    new DmApp();
    const hints: [string, string, string][] = [
      ['Start battle', 'Start battle (Ctrl+Shift+.)', 'Control+Shift+.'],
      ['Previous turn', 'Previous turn (Ctrl+Shift+,)', 'Control+Shift+,'],
      ['Battle Menu', 'Battle Menu (Alt+Shift+L)', 'Alt+Shift+L'],
    ];
    for (const [name, title, keys] of hints) {
      const button = await control(name);
      expect(button).toHaveAttribute('title', title);
      expect(button).toHaveAttribute('aria-keyshortcuts', keys);
    }
    expect(
      screen.getByRole('combobox', { name: 'create creature form. Name (required)' }),
    ).toHaveAttribute('title', 'Name (Alt+Shift+K)');
  });

  test('are on Damage and Heal', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '10', '10');
    expect(await control('Damage goblin')).toHaveAttribute('title', 'Damage (Enter)');
    expect(await control('Heal goblin')).toHaveAttribute('title', 'Heal (Shift+Enter)');
  });

  test('use a Mac its own keys', async () => {
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('MacIntel');
    new DmApp();
    const start = await control('Start battle');
    expect(start).toHaveAttribute('title', 'Start battle (⌘⇧.)');
    expect(start).toHaveAttribute('aria-keyshortcuts', 'Meta+Shift+.');
  });

  test('are keycaps in the battle menu, outside the item names', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    const search = screen.getByRole('menuitem', { name: 'Search rules' });
    expect(search).toHaveTextContent('Ctrl+Shift+F');
    expect(search).toHaveAttribute('aria-keyshortcuts', 'Control+Shift+F');
    expect(screen.getByRole('menuitem', { name: 'Keyboard shortcuts' })).toHaveTextContent('?');
  });

  test('are not in the menu of a touch-only device', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(pointer: coarse) and (not (any-pointer: fine))',
      addEventListener() {},
      removeEventListener() {},
    }));
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    const search = screen.getByRole('menuitem', { name: 'Search rules' });
    expect(search).not.toHaveTextContent('Ctrl');
    expect(search).not.toHaveAttribute('aria-keyshortcuts');
  });
});
