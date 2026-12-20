import DmApp from '../page-object-models/dmApp';

async function battle() {
  const dmApp = new DmApp();
  await dmApp.createCreatureForm.addCreature('goblin', '15');
  await dmApp.createCreatureForm.addCreature('orc', '10');
  return dmApp;
}

describe("A Creature's Reaction", () => {
  it('shows as available in the card header', async () => {
    const dmApp = await battle();
    await dmApp.reactionChip.assertAvailable('goblin');
  });

  it('is marked used with a click, and restored with another', async () => {
    const dmApp = await battle();
    await dmApp.reactionChip.tap('goblin');
    await dmApp.reactionChip.assertUsed('goblin');
    await dmApp.reactionChip.tap('goblin');
    await dmApp.reactionChip.assertAvailable('goblin');
  });

  it("comes back as its Creature's turn starts, not as the round changes", async () => {
    const dmApp = await battle();
    await dmApp.battleToolbar.startBattle();
    await dmApp.reactionChip.tap('orc');
    await dmApp.reactionChip.tap('goblin');
    await dmApp.battleToolbar.nextTurn(); // the orc's turn
    await dmApp.reactionChip.assertAvailable('orc');
    await dmApp.reactionChip.assertUsed('goblin');
  });

  it('is marked used again by Previous turn when the Next turn it undoes restored it', async () => {
    const dmApp = await battle();
    await dmApp.battleToolbar.startBattle();
    await dmApp.reactionChip.tap('orc');
    await dmApp.battleToolbar.nextTurn();
    await dmApp.reactionChip.assertAvailable('orc');
    await dmApp.battleToolbar.previousTurn();
    await dmApp.reactionChip.assertUsed('orc');
  });

  it.each(['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'])(
    "can't react while %s, saying so, and isn't marked used",
    async (condition) => {
      const dmApp = await battle();
      await dmApp.creatureToolbar.selectTool('goblin', 'Conditions');
      await dmApp.conditionsTool.selectCondition('goblin', condition);
      await dmApp.reactionChip.assertCantReact('goblin', condition);
      await dmApp.reactionChip.tap('goblin');
      await dmApp.reactionChip.assertCantReact('goblin', condition);
      await dmApp.conditionsTool.removeConditionChip('goblin', condition);
      await dmApp.reactionChip.assertAvailable('goblin');
    },
  );

  it("can't react while down, and is as it was once stabilized", async () => {
    const dmApp = await battle();
    await dmApp.reactionChip.tap('goblin');
    await dmApp.creatureToolbar.downOrStabilize('goblin', 'Down');
    await dmApp.reactionChip.assertCantReact('goblin', 'Unconscious');
    await dmApp.conditionsTool.removeConditionChip('goblin', 'Unconscious');
    await dmApp.reactionChip.assertCantReact('goblin', 'Dead');
    await dmApp.creatureToolbar.downOrStabilize('goblin', 'Stabilize');
    await dmApp.reactionChip.assertUsed('goblin');
  });
});
