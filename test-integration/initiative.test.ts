import DmApp from './page-object-models/dmApp';

describe('Start battle', () => {
  test('the start battle button is disabled if there are no creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.battleToolbar.assertStartBattleDisabled();
  });

  test('reads "Start (N missing)" while any Creature has no initiative', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.createCreatureForm.addCreature('goblin 3');
    await dmApp.battleToolbar.assertStartMissing(2);
  });

  test("doesn't start, or show an error, while a Creature has no initiative", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.battleToolbar.startBattle();
    dmApp.assertNoErrors();
    await dmApp.assertCreatureInactive('goblin');
  });

  test('focuses the initiative of a Creature missing it at the start of the list', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.battleToolbar.startBattle();
    await dmApp.initiativeTool.assertFieldFocused('goblin');
  });

  test('focuses the first Creature missing initiative', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.createCreatureForm.addCreature('goblin 3');
    await dmApp.battleToolbar.startBattle();
    await dmApp.initiativeTool.assertFieldFocused('goblin 2');
  });

  test('reads "Start battle" once every Creature has initiative', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '4');
    await dmApp.battleToolbar.assertStartMissing(0);
  });
  test('makes the first creature in the initiative order active', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2', '2');
    await dmApp.createCreatureForm.addCreature('goblin 3', '3');
    await dmApp.battleToolbar.startBattle();
    await dmApp.assertCreatureActive('goblin 3');
    await dmApp.assertCreatureInactive('goblin 2');
    await dmApp.assertCreatureInactive('goblin 1');
  });
});

describe('Next turn', () => {
  test('makes the next creature in the initiative order active', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2', '2');
    await dmApp.createCreatureForm.addCreature('goblin 3', '3');
    await dmApp.battleToolbar.startBattle();
    await dmApp.battleToolbar.nextTurn();
    await dmApp.assertCreatureInactive('goblin 3');
    await dmApp.assertCreatureActive('goblin 2');
    await dmApp.assertCreatureInactive('goblin 1');
  });

  test('makes the last creature in the initiative order active', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2', '2');
    await dmApp.createCreatureForm.addCreature('goblin 3', '3');
    await dmApp.battleToolbar.startBattle();
    await dmApp.battleToolbar.advanceTurns(2);
    await dmApp.assertCreatureInactive('goblin 3');
    await dmApp.assertCreatureInactive('goblin 2');
    await dmApp.assertCreatureActive('goblin 1');
  });

  test('makes the first creature in the initiative order active again at the start of a new round', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2', '2');
    await dmApp.createCreatureForm.addCreature('goblin 3', '3');
    await dmApp.battleToolbar.startBattle();
    await dmApp.battleToolbar.advanceTurns(3);
    await dmApp.assertCreatureActive('goblin 3');
    await dmApp.assertCreatureInactive('goblin 2');
    await dmApp.assertCreatureInactive('goblin 1');
  });
});
