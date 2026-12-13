import DmApp from './page-object-models/dmApp';

describe('Initiative rail', () => {
  it('has every Creature still to come before the battle starts', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '15');
    await dmApp.createCreatureForm.addCreature('owlbear', '10');
    await dmApp.assertTurnPositions([
      ['goblin', 'todo'],
      ['owlbear', 'todo'],
    ]);
  });

  it('shows who has gone, who is active and who is up next', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '15');
    await dmApp.createCreatureForm.addCreature('owlbear', '10');
    await dmApp.createCreatureForm.addCreature('wolf', '5');
    await dmApp.battleToolbar.startBattle();
    await dmApp.battleToolbar.nextTurn();
    await dmApp.assertTurnPositions([
      ['goblin', 'done'],
      ['owlbear', 'active'],
      ['wolf', 'next'],
    ]);
  });

  it('can have a down Creature up next', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '15');
    await dmApp.createCreatureForm.addCreature('owlbear', '10');
    await dmApp.battleToolbar.startBattle();
    await dmApp.creatureToolbar.downOrStabilize('owlbear', 'Down');
    await dmApp.assertTurnPositions([
      ['goblin', 'active'],
      ['owlbear', 'next'],
    ]);
  });

  it('leaves a Creature added mid-round to come, after whoever is up next', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '15');
    await dmApp.createCreatureForm.addCreature('owlbear', '10');
    await dmApp.createCreatureForm.addCreature('wolf', '5');
    await dmApp.battleToolbar.startBattle();
    await dmApp.battleToolbar.nextTurn();
    await dmApp.createCreatureForm.addCreature('dragon', '20');
    await dmApp.assertTurnPositions([
      ['dragon', 'todo'],
      ['goblin', 'done'],
      ['owlbear', 'active'],
      ['wolf', 'next'],
    ]);
  });
});
