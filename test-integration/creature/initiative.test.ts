import DmApp from '../page-object-models/dmApp';
import random from '../../src/util/random';

vi.mock('../../src/util/random');

// The header chip shows initiative: the expanded card has no Initiative line,
// and no dice breakdown.
describe('Initiative display - DM', () => {
  beforeEach(() => {
    vi.mocked(random).mockReset();
    vi.mocked(random).mockReturnValue(0.999999);
  });

  test('has no Initiative line on the expanded card', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1d20+2');
    await dmApp.creature.expand('goblin');
    await dmApp.creature.assertExpandedTextNotVisible('goblin', 'Initiative');
    await dmApp.creature.assertExpandedTextNotVisible('goblin', '[20]');
  });

  test("shows a creature's initiative", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.initiativeTool.assertInitiative('goblin', 1);
  });

  test("shows a creature's initiative if it is 0", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '0');
    await dmApp.initiativeTool.assertInitiative('goblin', 0);
  });

  test("shows a creature's rolled initiative", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1d20+2');
    await dmApp.initiativeTool.assertInitiative('goblin', 22);
  });

  test("shows a creature's rolled initiative if it is 0", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1d20-20');
    await dmApp.initiativeTool.assertInitiative('goblin', 0);
  });

  test("shows a locked creature's new initiative after the battle has been reset", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1d20+2');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.menuTool.lockCreature('goblin');
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Reset battle');
    await dmApp.alert.clickYes();
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '1');
    await dmApp.initiativeTool.assertInitiative('goblin', 1);
  });

  test('shows no tie breaker number, even when tied', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.createCreatureForm.addCreature('ogre', '1');
    await dmApp.initiativeTool.moveInTie('ogre', 'up');
    await dmApp.creature.expand('goblin');
    await dmApp.creature.assertExpandedTextNotVisible('goblin', 'Tie');
  });
});
