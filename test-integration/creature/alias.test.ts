import DmApp from '../page-object-models/dmApp';

describe('Alias', () => {
  it('sets an Alias from More, shown under the name', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Ghost');
    await dmApp.creatureToolbar.selectTool('Ghost', 'More');
    await dmApp.menuTool.setAlias('Ghost', 'Mysterious glowing shape');
    await dmApp.creature.assertAlias('Ghost', 'Mysterious glowing shape');
    await dmApp.menuTool.assertAliasField('Ghost', 'Mysterious glowing shape');
  });

  it('changes an Alias', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Ghost');
    await dmApp.creatureToolbar.selectTool('Ghost', 'More');
    await dmApp.menuTool.setAlias('Ghost', 'Glowing shape');
    await dmApp.menuTool.setAlias('Ghost', 'Cold mist');
    await dmApp.creature.assertAlias('Ghost', 'Cold mist');
  });

  it('clears an Alias', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Ghost');
    await dmApp.creatureToolbar.selectTool('Ghost', 'More');
    await dmApp.menuTool.setAlias('Ghost', 'Glowing shape');
    await dmApp.menuTool.clearAlias('Ghost');
    await dmApp.creature.assertAlias('Ghost', null);
    await dmApp.menuTool.assertAliasField('Ghost', '');
  });

  it('clears an Alias set to nothing', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Ghost');
    await dmApp.creatureToolbar.selectTool('Ghost', 'More');
    await dmApp.menuTool.setAlias('Ghost', 'Glowing shape');
    await dmApp.menuTool.setAlias('Ghost', ' ');
    await dmApp.creature.assertAlias('Ghost', null);
  });

  it('has no Alias unless one is set', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Ghost');
    await dmApp.creature.assertAlias('Ghost', null);
  });

  it('sets an Alias from the create form', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.enterCreatureName('Ghost');
    await dmApp.createCreatureForm.enterAlias('Glowing shape');
    await dmApp.createCreatureForm.submitCreature();
    await dmApp.creature.assertAlias('Ghost', 'Glowing shape');
  });

  it('numbers an Alias from the create form with the Quantity', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.enterCreatureName('Ghost');
    await dmApp.createCreatureForm.enterQuantity('2');
    await dmApp.createCreatureForm.enterAlias('Glowing shape');
    await dmApp.createCreatureForm.submitCreature();
    await dmApp.creature.assertAlias('Ghost #1', 'Glowing shape #1');
    await dmApp.creature.assertAlias('Ghost #2', 'Glowing shape #2');
  });
});
