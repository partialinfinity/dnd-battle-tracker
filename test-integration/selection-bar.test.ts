import DmApp from './page-object-models/dmApp';

// Selects the first Creature from its card, then the others from the
// unselected list.
async function select(dmApp: DmApp, ...names: string[]) {
  const [first, ...rest] = names;
  await dmApp.creatureToolbar.selectTool(first, 'Select');
  for (const name of rest) await dmApp.creature.select(name);
}

async function goblins(dmApp: DmApp, count = 3) {
  for (let i = 1; i <= count; i += 1) {
    await dmApp.createCreatureForm.addCreature(`goblin ${i}`, null, '10');
  }
}

describe('Selection bar', () => {
  it('is closed while nothing is selected', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp, 1);
    dmApp.selectionBar.assertClosed();
  });

  it('opens with the number selected', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp);
    await select(dmApp, 'goblin 1', 'goblin 2');
    await dmApp.selectionBar.assertCount(2);
  });

  it('closes when the selection is cleared with ×', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp);
    await select(dmApp, 'goblin 1', 'goblin 2');
    await dmApp.selectionBar.unselectAll();
    dmApp.selectionBar.assertClosed();
    await dmApp.selectTool.assertNotPressed('goblin 1');
  });

  it('damages every selected Creature', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp);
    await select(dmApp, 'goblin 1', 'goblin 3');
    await dmApp.selectionBar.damage('4');
    await dmApp.selectionBar.assertStatus('Damaged 4');
    await dmApp.selectionBar.unselectAll();
    await dmApp.hpTool.assertHitPoints('goblin 1', '6 of 10 hit points');
    await dmApp.hpTool.assertHitPoints('goblin 2', '10 of 10 hit points');
    await dmApp.hpTool.assertHitPoints('goblin 3', '6 of 10 hit points');
  });

  it('heals every selected Creature with Shift+Enter', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp, 2);
    await select(dmApp, 'goblin 1', 'goblin 2');
    await dmApp.selectionBar.damage('6');
    await dmApp.selectionBar.heal('2');
    await dmApp.selectionBar.assertStatus('Healed 2');
    await dmApp.selectionBar.unselectAll();
    await dmApp.hpTool.assertHitPoints('goblin 1', '6 of 10 hit points');
    await dmApp.hpTool.assertHitPoints('goblin 2', '6 of 10 hit points');
  });

  it('says so when none of the selection has hit points', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('ghost');
    await select(dmApp, 'ghost');
    await dmApp.selectionBar.damage('4');
    await dmApp.selectionBar.assertStatus('None of the selected Creatures have HP');
  });

  it('adds a condition to every selected Creature, then removes it', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp);
    await select(dmApp, 'goblin 1', 'goblin 2');
    await dmApp.selectionBar.toggleCondition('Blinded');
    await dmApp.selectionBar.assertCondition('Blinded', 'true');
    await dmApp.conditionsTool.assertConditionChip('goblin 1', 'Blinded');
    await dmApp.conditionsTool.assertConditionChip('goblin 2', 'Blinded');
    await dmApp.conditionsTool.assertNoConditionChip('goblin 3', 'Blinded');
    await dmApp.selectionBar.toggleCondition('Blinded');
    await dmApp.selectionBar.assertCondition('Blinded', 'false');
    await dmApp.conditionsTool.assertNoConditionChip('goblin 1', 'Blinded');
  });

  it('shows a condition only some of the selection have as mixed, and adds it to the rest', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp, 2);
    await select(dmApp, 'goblin 1');
    await dmApp.selectionBar.toggleCondition('Prone');
    await dmApp.creature.select('goblin 2');
    await dmApp.selectionBar.assertCondition('Prone', 'mixed');
    await dmApp.selectionBar.toggleCondition('Prone');
    await dmApp.selectionBar.assertCondition('Prone', 'true');
  });

  it('flips Down to Stabilize when all of the selection are down', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp, 2);
    await select(dmApp, 'goblin 1', 'goblin 2');
    await dmApp.selectionBar.press('Down');
    await dmApp.selectionBar.assertButton('Stabilize');
    await dmApp.selectionBar.assertNoButton('Down');
    await dmApp.selectionBar.press('Stabilize');
    await dmApp.selectionBar.assertButton('Down');
  });

  it('flips Lock to Unlock, and Hide to Show, when all of the selection agree', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp, 2);
    await select(dmApp, 'goblin 1', 'goblin 2');
    await dmApp.selectionBar.press('Lock');
    await dmApp.selectionBar.assertButton('Unlock');
    await dmApp.selectionBar.press('Hide from Players');
    await dmApp.selectionBar.assertButton('Show to Players');
  });

  it('keeps Down while only some of the selection are down', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp, 2);
    await select(dmApp, 'goblin 1');
    await dmApp.selectionBar.press('Down');
    await dmApp.creature.select('goblin 2');
    await dmApp.selectionBar.assertButton('Down');
  });

  it('removes the selection after confirming', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp);
    await select(dmApp, 'goblin 1', 'goblin 3');
    await dmApp.selectionBar.remove();
    await DmApp.assertCreatureList(['goblin 2']);
    dmApp.selectionBar.assertClosed();
  });

  it('leaves locked Creatures, and says how many stay', async () => {
    const dmApp = new DmApp();
    await goblins(dmApp);
    await select(dmApp, 'goblin 1');
    await dmApp.selectionBar.press('Lock');
    await dmApp.creature.select('goblin 2');
    await dmApp.selectionBar.assertButton('Remove (1 locked stay)');
    await dmApp.selectionBar.remove();
    await dmApp.selectionBar.assertCount(1);
    await dmApp.selectTool.assertPressed('goblin 1');
    await dmApp.selectionBar.unselectAll();
    await DmApp.assertCreatureList(['goblin 1', 'goblin 3']);
  });
});
