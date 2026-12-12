import DmApp from '../page-object-models/dmApp';
import FileSystem from '../../src/util/fileSystem';

vi.mock('../../src/util/fileSystem');

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(FileSystem.isSaveSupported).mockReturnValue(true);
});

describe('Save battle', () => {
  test('closes the Battle Menu', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Save battle');
    await dmApp.battleMenu.assertClosed();
  });

  test('saves the battle', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Save battle');
    expect(FileSystem.save).toHaveBeenCalled();
  });

  test('is not displayed if the browser does not support saving', async () => {
    vi.mocked(FileSystem.isSaveSupported).mockReturnValue(false);
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItemNotVisible('Save battle');
  });
});
