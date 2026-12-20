import { within } from '@testing-library/react';
import DmApp from '../page-object-models/dmApp';

/** The goblin's turn: the orc's Reaction is its own to spend. */
async function goblinsTurn() {
  const dmApp = new DmApp();
  await dmApp.createCreatureForm.addCreature('goblin', '15');
  await dmApp.createCreatureForm.addCreature('orc', '10');
  await dmApp.spellRows.addSpell('orc', 'Leveled', 'Hellish Rebuke', {
    level: '1st',
    reaction: true,
  });
  await dmApp.battleToolbar.startBattle();
  return dmApp;
}

describe('A spell or ability that uses a Reaction', () => {
  it("marks its Creature's Reaction used when used during another's turn", async () => {
    const dmApp = await goblinsTurn();
    await dmApp.spellRows.useSpell('orc', 'Hellish Rebuke');
    await dmApp.reactionChip.assertUsed('orc');
    await dmApp.spellRows.assertUndoLine(
      'orc',
      'Used a 1st-level slot: Hellish Rebuke · Reaction used',
    );
  });

  it('gives back the Reaction with the use, on Undo', async () => {
    const dmApp = await goblinsTurn();
    await dmApp.spellRows.useSpell('orc', 'Hellish Rebuke');
    await dmApp.spellRows.undo('orc');
    await dmApp.reactionChip.assertAvailable('orc');
    await dmApp.spellRows.assertExpended('orc', 'Hellish Rebuke', false);
  });

  it("leaves the Reaction alone on its own Creature's turn", async () => {
    const dmApp = await goblinsTurn();
    await dmApp.battleToolbar.nextTurn();
    await dmApp.spellRows.useSpell('orc', 'Hellish Rebuke');
    await dmApp.reactionChip.assertAvailable('orc');
    await dmApp.spellRows.assertUndoLine('orc', 'Used a 1st-level slot: Hellish Rebuke');
  });

  it('marks nothing for a spell without the box ticked', async () => {
    const dmApp = await goblinsTurn();
    await dmApp.spellRows.addSpell('orc', 'Leveled', 'Burning Hands', { level: '1st' });
    await dmApp.spellRows.useSpell('orc', 'Burning Hands');
    await dmApp.reactionChip.assertAvailable('orc');
  });

  it('marks nothing more once the Reaction is used, and Undo leaves it used', async () => {
    const dmApp = await goblinsTurn();
    await dmApp.reactionChip.tap('orc');
    await dmApp.spellRows.useSpell('orc', 'Hellish Rebuke');
    await dmApp.spellRows.assertUndoLine('orc', 'Used a 1st-level slot: Hellish Rebuke');
    await dmApp.spellRows.undo('orc');
    await dmApp.reactionChip.assertUsed('orc');
  });

  it('marks it for an ability ticked in the change form', async () => {
    const dmApp = await goblinsTurn();
    await dmApp.spellRows.addSpell('orc', 'Limited', 'Parry', {
      kind: 'Ability',
      limit: 'Per rest',
    });
    await dmApp.spellRows.changeSpell('orc', 'Parry', { reaction: true });
    await dmApp.spellRows.useSpell('orc', 'Parry');
    await dmApp.reactionChip.assertUsed('orc');
  });

  it("counts an SRD monster's Reactions section by itself", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '15');
    await dmApp.createCreatureForm.addSrdCreature('Mage');
    await dmApp.initiativeTool.setCreatureInitiative('Mage', '5');
    await dmApp.battleToolbar.startBattle();
    await dmApp.spellRows.useSpell('Mage', 'Shield');
    await dmApp.reactionChip.assertUsed('Mage');
    await dmApp.spellRows.undo('Mage');
    await dmApp.reactionChip.assertAvailable('Mage');
    await dmApp.spellRows.useSpell('Mage', 'Fireball');
    await dmApp.reactionChip.assertAvailable('Mage');
  });

  it("ticks the box by itself for an SRD spell cast as a Reaction, as the SRD's casting time says", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('orc', '10');
    const dialog = await dmApp.spellRows.typeSpell('orc', 'Leveled', 'Shield', { srd: true });
    await dmApp.spellRows.assertReactionBox(dialog, true);
  });

  it('leaves the box unticked for an SRD spell that is not cast as a Reaction', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('orc', '10');
    const dialog = await dmApp.spellRows.typeSpell('orc', 'Leveled', 'Fireball', { srd: true });
    await dmApp.spellRows.assertReactionBox(dialog, false);
  });

  it('keeps the box as it was unticked by hand, over the SRD, in the change form', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('orc', '10');
    const form = await dmApp.spellRows.typeSpell('orc', 'Leveled', 'Shield', { srd: true });
    await dmApp.spellRows.assertReactionBox(form, true);
    await dmApp.spellRows.setOptions(form, { reaction: false });
    await dmApp.user.click(within(form).getByRole('button', { name: 'Add' }));
    await dmApp.spellRows.closeDialog('orc');
    const dialog = await dmApp.spellRows.openDetails('orc', 'Shield');
    await dmApp.user.click(within(dialog).getByRole('button', { name: 'Change' }));
    await dmApp.spellRows.assertReactionBox(dialog, false);
  });
});
