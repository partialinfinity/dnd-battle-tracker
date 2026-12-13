import DmApp from './page-object-models/dmApp';

const colorScheme = () => document.documentElement.style.colorScheme;

describe('Theme setting', () => {
  afterEach(() => {
    document.documentElement.style.colorScheme = '';
  });

  it('follows the system by default', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertThemeChecked('System theme');
    expect(colorScheme()).toBe('light dark');
  });

  it('offers System, Light and Dark, saving the choice on this device', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Dark theme');
    expect(window.localStorage.getItem('theme')).toBe('dark');
    expect(colorScheme()).toBe('dark');

    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertThemeChecked('Dark theme');
    await dmApp.battleMenu.selectMenuItem('Light theme');
    expect(window.localStorage.getItem('theme')).toBe('light');
    expect(colorScheme()).toBe('light');

    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('System theme');
    expect(window.localStorage.getItem('theme')).toBe('system');
    expect(colorScheme()).toBe('light dark');
  });

  it('restores the saved setting', async () => {
    window.localStorage.setItem('theme', 'dark');
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertThemeChecked('Dark theme');
    expect(colorScheme()).toBe('dark');
  });

  it('ignores an unknown saved setting', async () => {
    window.localStorage.setItem('theme', 'sepia');
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertThemeChecked('System theme');
    expect(colorScheme()).toBe('light dark');
  });
});
