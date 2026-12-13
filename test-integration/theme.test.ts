import DmApp from './page-object-models/dmApp';

const colorScheme = () => document.documentElement.style.colorScheme;

describe('Theme setting', () => {
  afterEach(() => {
    document.documentElement.style.colorScheme = '';
  });

  it('follows the system by default', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItem('Theme: System');
    expect(colorScheme()).toBe('light dark');
  });

  it('cycles System, Light and Dark, saving each on this device', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Theme: System');
    expect(window.localStorage.getItem('theme')).toBe('light');
    expect(colorScheme()).toBe('light');

    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Theme: Light');
    expect(window.localStorage.getItem('theme')).toBe('dark');
    expect(colorScheme()).toBe('dark');

    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Theme: Dark');
    expect(window.localStorage.getItem('theme')).toBe('system');
    expect(colorScheme()).toBe('light dark');
  });

  it('restores the saved setting', async () => {
    window.localStorage.setItem('theme', 'dark');
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItem('Theme: Dark');
    expect(colorScheme()).toBe('dark');
  });

  it('ignores an unknown saved setting', async () => {
    window.localStorage.setItem('theme', 'sepia');
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItem('Theme: System');
    expect(colorScheme()).toBe('light dark');
  });
});
