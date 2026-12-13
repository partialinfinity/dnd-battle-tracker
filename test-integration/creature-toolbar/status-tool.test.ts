import DmApp from '../page-object-models/dmApp';

describe('Down and Stabilize, in the HP menu', () => {
  it('keeps the HP menu open', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.downOrStabilize('goblin', 'Down');
    await dmApp.creatureToolbar.assertToolMenuVisible('goblin');
  });

  it('downs a creature', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.downOrStabilize('goblin', 'Down');
    await dmApp.statusTool.assertPressed('goblin');
    await DmApp.assertCreatureVisible('goblin', null, null, 'Unconscious');
  });

  it('downs all selected creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', null, '7');
    await dmApp.createCreatureForm.addCreature('goblin 2', null, '7');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');
    await dmApp.creatureToolbar.downOrStabilize('goblin 1', 'Down');
    await DmApp.assertCreatureVisible('goblin 1', '0', null, 'Unconscious');
    await DmApp.assertCreatureVisible('goblin 2', '0', null, 'Unconscious');
  });

  it('stabilizes a creature when pressed again', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '7');
    await dmApp.creatureToolbar.downOrStabilize('goblin', 'Down');
    await dmApp.creatureToolbar.downOrStabilize('goblin', 'Stabilize');
    await dmApp.statusTool.assertNotPressed('goblin');
    await DmApp.assertCreatureVisible('goblin', '0', null, 'Unconscious');
  });

  it('stabilizes all selected creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', null, '7');
    await dmApp.createCreatureForm.addCreature('goblin 2', null, '7');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');
    await dmApp.creatureToolbar.downOrStabilize('goblin 1', 'Down');
    await dmApp.creatureToolbar.downOrStabilize('goblin 1', 'Stabilize');
    await dmApp.statusTool.assertNotPressed('goblin 1');
    await DmApp.assertCreatureVisible('goblin 1', '0', null, 'Unconscious');
    await DmApp.assertCreatureVisible('goblin 2', '0', null, 'Unconscious');
  });
});
