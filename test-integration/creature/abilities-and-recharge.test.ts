import { screen } from '@testing-library/react';
import DmApp from '../page-object-models/dmApp';
import random from '../../src/util/random';

vi.mock('../../src/util/random');

/** A d6 roll of this number, from the mocked random. */
const nextRoll = (d6: number) => vi.mocked(random).mockReturnValue((d6 - 0.5) / 6);

async function dragon() {
  const dmApp = new DmApp();
  await dmApp.createCreatureForm.addSrdCreature('Adult Red Dragon');
  return dmApp;
}

const DRAGON = 'Adult Red Dragon';

describe('Abilities on the Limited row', () => {
  it("prefills an SRD monster's Recharge, leaving Legendary Resistance and Multiattack", async () => {
    const dmApp = await dragon();
    await dmApp.spellRows.assertRow(DRAGON, 'Limited', ['Fire Breath']);
    await dmApp.spellRows.assertPips(DRAGON, 'Fire Breath use', 1, 0);
    await dmApp.spellRows.assertDetails(DRAGON, 'Fire Breath', 'Ability · Recharge 5–6');
  });

  it("shows an SRD ability's text from its monster's stat block", async () => {
    const dmApp = await dragon();
    const dialog = await dmApp.spellRows.openDetails(DRAGON, 'Fire Breath');
    expect(await dmApp.spellRows.findSrdText(dialog)).toHaveTextContent(
      'Dexterity Saving Throw: DC 21',
    );
  });

  it('adds a homebrew ability, with no level, and removes it whole', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.spellRows.addSpell('goblin', 'Limited', 'Nimble Escape', {
      kind: 'Ability',
      uses: 2,
    });
    await dmApp.spellRows.assertRow('goblin', 'Limited', ['Nimble Escape']);
    await dmApp.spellRows.assertPips('goblin', 'Nimble Escape use', 2, 0);
    await dmApp.spellRows.assertDetails('goblin', 'Nimble Escape', 'Ability · 2/day');
    await dmApp.spellRows.closeDetails();

    await dmApp.spellRows.removeSpell('goblin', 'Nimble Escape');
    await dmApp.spellRows.assertNoRow('goblin', 'Limited');
    await dmApp.spellRows.undo('goblin');
    await dmApp.spellRows.assertRow('goblin', 'Limited', ['Nimble Escape']);
  });

  it("offers its monster's abilities in the search, filling their limit", async () => {
    const dmApp = await dragon();
    await dmApp.spellRows.removeSpell(DRAGON, 'Fire Breath');
    await dmApp.spellRows.addSpell(DRAGON, 'Limited', 'Fire Breath', { srd: true });
    await dmApp.spellRows.assertDetails(DRAGON, 'Fire Breath', 'Ability · Recharge 5–6');
  });
});

describe('Recharge prompts', () => {
  async function spentDragon() {
    const dmApp = await dragon();
    await dmApp.spellRows.useSpell(DRAGON, 'Fire Breath');
    await dmApp.spellRows.assertPips(DRAGON, 'Fire Breath use', 0, 1);
    await dmApp.initiativeTool.setCreatureInitiative(DRAGON, '12');
    vi.mocked(random).mockClear();
    return dmApp;
  }

  it('asks for none before the Battle starts', async () => {
    const dmApp = await spentDragon();
    await dmApp.spellRows.assertNoRechargePrompt(DRAGON, 'Fire Breath');
  });

  it('rolls a d6 when its turn starts, restoring it on a 5 or 6', async () => {
    const dmApp = await spentDragon();
    await dmApp.battleToolbar.startBattle();
    const prompt = await dmApp.spellRows.findRechargePrompt(DRAGON, 'Fire Breath');
    expect(prompt).toHaveTextContent('Fire Breath is spent: it recharges on a 5–6.');

    nextRoll(5);
    await dmApp.spellRows.answerRecharge(DRAGON, 'Fire Breath', 'Roll d6');
    await dmApp.spellRows.assertPips(DRAGON, 'Fire Breath use', 1, 0);
    await dmApp.spellRows.assertNoRechargePrompt(DRAGON, 'Fire Breath');
    await dmApp.spellRows.assertUndoLine(DRAGON, 'Rolled 5: Fire Breath recharged');
    expect(screen.getByRole('status', { name: 'Last spell change' })).toHaveFocus();
  });

  it('leaves it spent on a lower roll, and asks again at its next turn', async () => {
    const dmApp = await spentDragon();
    await dmApp.battleToolbar.startBattle();
    nextRoll(4);
    await dmApp.spellRows.answerRecharge(DRAGON, 'Fire Breath', 'Roll d6');
    await dmApp.spellRows.assertPips(DRAGON, 'Fire Breath use', 0, 1);
    await dmApp.spellRows.assertUndoLine(DRAGON, 'Rolled 4: Fire Breath is still spent');

    await dmApp.battleToolbar.nextTurn();
    await dmApp.spellRows.findRechargePrompt(DRAGON, 'Fire Breath');
  });

  it('rolls nothing for Not now', async () => {
    const dmApp = await spentDragon();
    await dmApp.battleToolbar.startBattle();
    await dmApp.spellRows.answerRecharge(DRAGON, 'Fire Breath', 'Not now');
    await dmApp.spellRows.assertNoRechargePrompt(DRAGON, 'Fire Breath');
    await dmApp.spellRows.assertPips(DRAGON, 'Fire Breath use', 0, 1);
    expect(random).not.toHaveBeenCalled();
  });

  it('goes when restored by hand', async () => {
    const dmApp = await spentDragon();
    await dmApp.battleToolbar.startBattle();
    await dmApp.spellRows.tapPip(DRAGON, 'Fire Breath use 1 of 1, spent');
    await dmApp.spellRows.assertNoRechargePrompt(DRAGON, 'Fire Breath');
  });

  it('is still asking after a reload, and stays answered', async () => {
    const dmApp = await spentDragon();
    await dmApp.battleToolbar.startBattle();
    dmApp.close();
    const reloaded = new DmApp();
    await reloaded.spellRows.findRechargePrompt(DRAGON, 'Fire Breath');
    await reloaded.spellRows.answerRecharge(DRAGON, 'Fire Breath', 'Not now');
    reloaded.close();
    const again = new DmApp();
    await again.spellRows.findCard(DRAGON);
    await again.spellRows.assertNoRechargePrompt(DRAGON, 'Fire Breath');
  });
});
