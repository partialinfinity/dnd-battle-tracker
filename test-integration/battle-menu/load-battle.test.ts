import DmApp from '../page-object-models/dmApp';
import FileSystem from '../../src/util/fileSystem';
import defaultState from '../../test/fixtures/battle';

vi.mock('../../src/util/fileSystem');

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(FileSystem.isSaveSupported).mockReturnValue(true);
});

describe('Load battle', () => {
  test('closes the Battle Menu', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Load battle');
    await dmApp.battleMenu.assertClosed();
  });

  test('loads the battle', async () => {
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(defaultState));
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.loadBattle();
    await DmApp.assertCreatureList(['Wellby', 'Goblin #1', 'Goblin #2']);
  });

  test('loads an old file with links to another site, and links to none of them', async () => {
    const evil = 'https://evil.example/';
    const [wellby, ...rest] = defaultState.creatures;
    const old = {
      ...defaultState,
      creatures: [
        {
          ...wellby,
          statBlock: `${evil}stat-block`,
          conditions: [
            { text: 'Blinded', appliedAtRound: 0, appliedAtSeconds: 0, url: evil, id: 'blinded-0' },
            { text: 'Odd', appliedAtRound: 0, appliedAtSeconds: 0, url: evil, id: 'odd-0' },
          ],
        },
        ...rest,
      ],
    };
    vi.mocked(FileSystem.load).mockResolvedValue(JSON.stringify(old));
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.loadBattle();
    await DmApp.assertCreatureList(['Wellby', 'Goblin #1', 'Goblin #2']);
    await dmApp.creature.expand('Wellby');

    const hrefs = [...document.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.filter((href) => href.includes('evil.example'))).toEqual([]);
    expect(hrefs).toContain(
      'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Blinded',
    );
  });

  test('is not displayed if the browser does not support loading', async () => {
    vi.mocked(FileSystem.isSaveSupported).mockReturnValue(false);
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItemNotVisible('Load battle');
  });
});
