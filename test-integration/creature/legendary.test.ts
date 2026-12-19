import DmApp from '../page-object-models/dmApp';

const LICH = 'Lich';

async function lich() {
  const dmApp = new DmApp();
  await dmApp.createCreatureForm.addSrdCreature(LICH);
  return dmApp;
}

describe('Legendary Actions and Resistance', () => {
  it("prefills an SRD monster's Legendary Actions at cost 1, a pool of 3, and its Resistance out of lair", async () => {
    const dmApp = await lich();
    await dmApp.spellRows.assertLegendaryActions(LICH, [
      'Deathly Teleport, costs 1',
      'Disrupt Life, costs 1',
    ]);
    await dmApp.spellRows.assertPips(LICH, 'Legendary Action', 3, 0);
    await dmApp.spellRows.assertPips(LICH, 'Legendary Resistance', 4, 0);
    await dmApp.spellRows.assertDetails(
      LICH,
      'Deathly Teleport',
      'Legendary Action · Costs 1 · Once until its next turn',
    );
  });

  it("shows a Legendary Action's text from its monster's stat block", async () => {
    const dmApp = await lich();
    const dialog = await dmApp.spellRows.openDetails(LICH, 'Disrupt Life');
    expect(await dmApp.spellRows.findSrdText(dialog)).toHaveTextContent(
      'Constitution Saving Throw: DC 20',
    );
  });

  it('takes an action for its cost, with Undo', async () => {
    const dmApp = await lich();
    await dmApp.spellRows.takeLegendaryAction(LICH, 'Disrupt Life');
    await dmApp.spellRows.assertPips(LICH, 'Legendary Action', 2, 1);
    await dmApp.spellRows.assertUndoLine(LICH, 'Took Disrupt Life: 1 Legendary Action');
    await dmApp.spellRows.undo(LICH);
    await dmApp.spellRows.assertPips(LICH, 'Legendary Action', 3, 0);
  });

  it('marks an action taken once until its next turn, and taking it again takes it back', async () => {
    const dmApp = await lich();
    await dmApp.spellRows.takeLegendaryAction(LICH, 'Deathly Teleport');
    await dmApp.spellRows.assertTakenThisTurn(LICH, 'Deathly Teleport');
    await dmApp.spellRows.assertPips(LICH, 'Legendary Action', 2, 1);
    await dmApp.spellRows.takeLegendaryAction(LICH, 'Deathly Teleport');
    await dmApp.spellRows.assertTakenThisTurn(LICH, 'Deathly Teleport', false);
    await dmApp.spellRows.assertPips(LICH, 'Legendary Action', 3, 0);
  });

  it('undoes an action taken once until its next turn, clearing its mark', async () => {
    const dmApp = await lich();
    await dmApp.spellRows.takeLegendaryAction(LICH, 'Deathly Teleport');
    await dmApp.spellRows.undo(LICH);
    await dmApp.spellRows.assertTakenThisTurn(LICH, 'Deathly Teleport', false);
    await dmApp.spellRows.assertPips(LICH, 'Legendary Action', 3, 0);
  });

  it("turns the once setting off when a monster action's name is typed on into homebrew", async () => {
    const dmApp = await lich();
    await dmApp.spellRows.addLegendaryAction(LICH, 'Deathly Teleporter');
    const dialog = await dmApp.spellRows.openDetails(LICH, 'Deathly Teleporter');
    expect(dialog).toHaveTextContent('Legendary Action · Costs 1');
    expect(dialog).not.toHaveTextContent('Once until its next turn');
  });

  it('spends and restores crowns and shields', async () => {
    const dmApp = await lich();
    await dmApp.spellRows.tapPip(LICH, 'Legendary Resistance 1 of 4, available');
    await dmApp.spellRows.assertPips(LICH, 'Legendary Resistance', 3, 1);
    await dmApp.spellRows.tapPip(LICH, 'Legendary Resistance 4 of 4, spent');
    await dmApp.spellRows.assertPips(LICH, 'Legendary Resistance', 4, 0);
    await dmApp.spellRows.tapPip(LICH, 'Legendary Action 1 of 3, available');
    await dmApp.spellRows.assertPips(LICH, 'Legendary Action', 2, 1);
  });

  it('refills the pool when Next turn comes round to it, leaving Resistance spent', async () => {
    const dmApp = await lich();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.initiativeTool.setCreatureInitiative(LICH, '20');
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '10');
    await dmApp.battleToolbar.startBattle();
    await dmApp.battleToolbar.nextTurn();
    await dmApp.spellRows.takeLegendaryAction(LICH, 'Deathly Teleport');
    await dmApp.spellRows.tapPip(LICH, 'Legendary Resistance 1 of 4, available');

    await dmApp.battleToolbar.nextTurn();
    await dmApp.spellRows.assertPips(LICH, 'Legendary Action', 3, 0);
    await dmApp.spellRows.assertTakenThisTurn(LICH, 'Deathly Teleport', false);
    await dmApp.spellRows.assertPips(LICH, 'Legendary Resistance', 3, 1);
  });

  it('adds a homebrew Legendary Action with its cost and once setting, and a pool of 3', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.spellRows.addLegendaryAction('goblin', 'Sneaky Stab', { cost: 2, once: true });
    await dmApp.spellRows.assertLegendaryActions('goblin', ['Sneaky Stab, costs 2']);
    await dmApp.spellRows.assertPips('goblin', 'Legendary Action', 3, 0);
    await dmApp.spellRows.assertDetails(
      'goblin',
      'Sneaky Stab',
      'Legendary Action · Costs 2 · Once until its next turn',
    );
  });

  it('adds a spell as a Legendary Action, with its level', async () => {
    const dmApp = await lich();
    await dmApp.spellRows.addLegendaryAction(LICH, 'Fireball', { srd: true });
    await dmApp.spellRows.assertDetails(LICH, 'Fireball', '3rd level · Legendary Action · Costs 1');
  });

  it("sets Legendary Resistance from its row's pencil", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.spellRows.stepLegendaryResistance('goblin', 'More', 2);
    await dmApp.spellRows.assertPips('goblin', 'Legendary Resistance', 2, 0);
  });

  it('removes a Legendary Action, taking the pool with the last', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.spellRows.addLegendaryAction('goblin', 'Sneaky Stab');
    await dmApp.spellRows.removeSpell('goblin', 'Sneaky Stab');
    await dmApp.spellRows.assertNoRow('goblin', 'Legendary');
    await dmApp.spellRows.undo('goblin');
    await dmApp.spellRows.assertPips('goblin', 'Legendary Action', 3, 0);
  });
});
