import DmApp from '../page-object-models/dmApp';

const LICH = 'Lich';
const DRAGON = 'Adult Red Dragon';
const HERO = 'goblin';

/** A Lich, an Adult Red Dragon and a player character, in that initiative order. */
async function battle() {
  const dmApp = new DmApp();
  await dmApp.createCreatureForm.addSrdCreature(LICH);
  await dmApp.createCreatureForm.addSrdCreature(DRAGON);
  await dmApp.createCreatureForm.addCreature(HERO);
  await dmApp.initiativeTool.setCreatureInitiative(LICH, '20');
  await dmApp.initiativeTool.setCreatureInitiative(DRAGON, '15');
  await dmApp.initiativeTool.setCreatureInitiative(HERO, '10');
  return dmApp;
}

/** The Battle started and moved on to the player character's turn. */
async function herosTurn() {
  const dmApp = await battle();
  await dmApp.battleToolbar.startBattle();
  await dmApp.battleToolbar.advanceTurns(2);
  return dmApp;
}

describe('Legendary Action cue', () => {
  it('gives no cue before the Battle starts', async () => {
    const dmApp = await battle();
    await dmApp.spellRows.assertNoCue(LICH);
    await dmApp.battleToolbar.assertCanAct([]);
  });

  it("cues every Creature that can act during another Creature's turn, in initiative order", async () => {
    const dmApp = await herosTurn();
    await dmApp.spellRows.assertCue(LICH, HERO);
    await dmApp.spellRows.assertCue(DRAGON, HERO);
    await dmApp.battleToolbar.assertCanAct([LICH, DRAGON]);
  });

  it('cues from the first turn of round 1, but not on its own turn', async () => {
    const dmApp = await battle();
    await dmApp.battleToolbar.startBattle();
    await dmApp.spellRows.assertNoCue(LICH);
    await dmApp.spellRows.assertCue(DRAGON, LICH);
    await dmApp.battleToolbar.assertCanAct([DRAGON]);
  });

  it('clears one cue with Skip and another by taking an action, until the next turn', async () => {
    const dmApp = await herosTurn();
    await dmApp.spellRows.skipCue(LICH);
    await dmApp.spellRows.takeLegendaryAction(DRAGON, 'Pounce');
    await dmApp.spellRows.assertNoCue(LICH);
    await dmApp.spellRows.assertNoCue(DRAGON);
    await dmApp.battleToolbar.assertCanAct([]);

    await dmApp.battleToolbar.nextTurn();
    // The Lich's own turn now: the Dragon, with 2 left, is cued again.
    await dmApp.spellRows.assertCue(DRAGON, LICH);
    await dmApp.battleToolbar.assertCanAct([DRAGON]);
  });

  it('keeps the Skip focused in the Legendary row', async () => {
    const dmApp = await herosTurn();
    await dmApp.spellRows.skipCue(LICH);
    const rows = await dmApp.spellRows.findRows(LICH);
    await vi.waitFor(() =>
      expect(rows.querySelector('[aria-label="Add to Legendary"]')).toHaveFocus(),
    );
  });

  it('gives no cue once the pool can pay for nothing', async () => {
    const dmApp = await herosTurn();
    // The first available crown each time: spent ones are at the end.
    for (let i = 0; i < 3; i += 1) {
      await dmApp.spellRows.tapPip(LICH, `Legendary Action 1 of 3, available`);
    }
    await dmApp.spellRows.assertNoCue(LICH);
    await dmApp.battleToolbar.assertCanAct([DRAGON]);
  });

  it('gives no cue to a Creature that is Stunned', async () => {
    const dmApp = await herosTurn();
    await dmApp.creatureToolbar.selectTool(LICH, 'Conditions');
    await dmApp.conditionsTool.selectCondition(LICH, 'Stunned');
    await dmApp.spellRows.assertNoCue(LICH);
    await dmApp.battleToolbar.assertCanAct([DRAGON]);
  });

  it('cues again after Back', async () => {
    const dmApp = await herosTurn();
    await dmApp.spellRows.skipCue(LICH);
    await dmApp.battleToolbar.previousTurn();
    await dmApp.spellRows.assertCue(LICH, DRAGON);
  });

  it('forgets a removed Creature', async () => {
    const dmApp = await herosTurn();
    await dmApp.creatureToolbar.selectTool(DRAGON, 'More');
    await dmApp.menuTool.removeCreature(DRAGON);
    await dmApp.alert.clickYes();
    await dmApp.battleToolbar.assertCanAct([LICH]);
  });

  it('keeps a Skip after a reload', async () => {
    const dmApp = await herosTurn();
    await dmApp.spellRows.skipCue(LICH);
    dmApp.close();
    const reloaded = new DmApp();
    await reloaded.spellRows.assertNoCue(LICH);
    await reloaded.spellRows.assertCue(DRAGON, HERO);
  });

  it('never stops Next turn', async () => {
    const dmApp = await herosTurn();
    await dmApp.battleToolbar.nextTurn();
    await dmApp.battleToolbar.assertRound(2);
  });
});
