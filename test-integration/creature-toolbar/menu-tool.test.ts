import DmApp from '../page-object-models/dmApp';

describe('Creature menu tool', () => {
  it('opens the tool menu when the Creature Menu toolbar button is selected', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.creatureToolbar.assertToolMenuVisible('goblin');
  });

  it('closes the tool menu when the Creature Menu toolbar button is unselected', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.creatureToolbar.assertToolMenuNotVisible('goblin');
  });
});

describe('Stat block tool', () => {
  it("contains a link to creature's stat block when it has been created from the SRD", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertCreatureStatBlockLink('Goblin');
  });

  it("does not link to creature's stat block when it has been created manually", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertNoCreatureStatBlockLink('Goblin');
  });

  it("contains a link to search for a creature's stat block when it has been created manually", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertCreatureSearchLink('Goblin');
  });

  it("does not contain a link to search for a creature's stat block when it has been created from the SRD", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertNoCreatureSearchLink('Goblin');
  });
});

describe('Lock tool', () => {
  it('is unlocked by default', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertCreatureUnlocked('Goblin');
  });

  it('locks a creature when clicked', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.lockCreature('Goblin');
    return dmApp.menuTool.assertCreatureLocked('Goblin');
  });

  it('unlocks a creature when clicked again', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.lockCreature('Goblin');
    await dmApp.menuTool.unlockCreature('Goblin');
    return dmApp.menuTool.assertCreatureUnlocked('Goblin');
  });

  it('locks all selected creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.lockCreature('goblin 1');
    await dmApp.menuTool.assertCreatureLocked('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    return dmApp.menuTool.assertCreatureLocked('goblin 2');
  });

  it('unlocks all selected creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.lockCreature('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    await dmApp.menuTool.lockCreature('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.unlockCreature('goblin 1');
    await dmApp.menuTool.assertCreatureUnlocked('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    return dmApp.menuTool.assertCreatureUnlocked('goblin 2');
  });

  it('handles a mix of locked and unlocked selected creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.lockCreature('goblin 1');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    await dmApp.menuTool.lockCreature('goblin 2');
    await dmApp.menuTool.assertCreatureLocked('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    return dmApp.menuTool.assertCreatureLocked('goblin 1');
  });
});

describe('Share tool', () => {
  it('is shown to Players by default', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertCreatureShown('Goblin');
  });

  it('hides a creature from Players when clicked', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.hideCreature('Goblin');
    return dmApp.menuTool.assertCreatureHidden('Goblin');
  });

  it('shows a creature to Players when clicked again', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.hideCreature('Goblin');
    await dmApp.menuTool.showCreature('Goblin');
    return dmApp.menuTool.assertCreatureShown('Goblin');
  });

  it('hides all selected creatures from Players', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.hideCreature('goblin 1');
    await dmApp.menuTool.assertCreatureHidden('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    return dmApp.menuTool.assertCreatureHidden('goblin 2');
  });

  it('shares all selected creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.hideCreature('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    await dmApp.menuTool.hideCreature('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.showCreature('goblin 1');
    await dmApp.menuTool.assertCreatureShown('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    return dmApp.menuTool.assertCreatureShown('goblin 2');
  });

  it('handles a mix of shown and hidden selected creatures', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.hideCreature('goblin 1');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    await dmApp.menuTool.hideCreature('goblin 2');
    await dmApp.menuTool.assertCreatureHidden('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    return dmApp.menuTool.assertCreatureHidden('goblin 1');
  });

  it("is disabled by default if it is the creature's turn", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', '1');
    await dmApp.battleToolbar.startBattle();
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertShowToPlayersDisabled('Goblin');
  });

  it('does nothing if clicked whilst disabled', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', '1');
    await dmApp.battleToolbar.startBattle();
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.hideCreature('Goblin');
    return dmApp.menuTool.assertCreatureShown('Goblin');
  });

  it("is enabled if it is the creature's turn but the creature is already hidden from Players", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', '1');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.hideCreature('Goblin');
    await dmApp.battleToolbar.startBattle();
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertShowToPlayersEnabled('Goblin');
  });

  it('shows a creature to Players during its turn', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', '1');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.hideCreature('Goblin');
    await dmApp.battleToolbar.startBattle();
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.showCreature('Goblin');
    return dmApp.menuTool.assertCreatureShown('Goblin');
  });
});

describe('Share HP tool', () => {
  it('is shown to Players by default', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertHPShown('Goblin');
  });

  it("hides a creature's HP from Players when clicked", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.hideHP('Goblin');
    return dmApp.menuTool.assertHPHidden('Goblin');
  });

  it("shows a creature's HP to Players when clicked again", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.hideHP('Goblin');
    await dmApp.menuTool.showHP('Goblin');
    return dmApp.menuTool.assertHPShown('Goblin');
  });

  it("hides all selected creatures' HP from Players", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.hideHP('goblin 1');
    await dmApp.menuTool.assertHPHidden('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    return dmApp.menuTool.assertHPHidden('goblin 2');
  });

  it("shares all selected creatures' HP", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.hideHP('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    await dmApp.menuTool.hideHP('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.showHP('goblin 1');
    await dmApp.menuTool.assertHPShown('goblin 1');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    return dmApp.menuTool.assertHPShown('goblin 2');
  });

  it('handles a mix of creatures with shown and hidden HP', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    await dmApp.menuTool.hideHP('goblin 1');

    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.creature.select('goblin 2');

    await dmApp.creatureToolbar.selectTool('goblin 2', 'More');
    await dmApp.menuTool.hideHP('goblin 2');
    await dmApp.menuTool.assertHPHidden('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'More');
    return dmApp.menuTool.assertHPHidden('goblin 1');
  });
});

describe('Remove tool', () => {
  it('does nothing when clicked if not confirmed', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', null, null, '2');
    await dmApp.creatureToolbar.selectTool('Goblin #1', 'More');
    await dmApp.menuTool.removeCreature('Goblin #1');
    return DmApp.assertCreatureList(['Goblin #1', 'Goblin #2']);
  });

  it('asks the user to confirm removing the creature', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', null, null, '2');
    await dmApp.creatureToolbar.selectTool('Goblin #1', 'More');
    await dmApp.menuTool.removeCreature('Goblin #1');
    return dmApp.alert.assertMessage('Are you sure you want to remove Goblin #1?');
  });

  it('closes the gap above the next card when the first Creature is removed', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', null, null, '2');
    await dmApp.creature.assertSpacedAsFirst('Goblin #2', false);
    await dmApp.creatureToolbar.selectTool('Goblin #1', 'More');
    await dmApp.menuTool.removeCreature('Goblin #1');
    await dmApp.alert.clickYes();
    await DmApp.assertCreatureList(['Goblin #2']);
    await dmApp.creature.assertSpacedAsFirst('Goblin #2', true);
  });

  it('removes a creature when confirmed', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', null, null, '2');
    await dmApp.creatureToolbar.selectTool('Goblin #1', 'More');
    await dmApp.menuTool.removeCreature('Goblin #1');
    await dmApp.alert.clickYes();
    return DmApp.assertCreatureList(['Goblin #2']);
  });

  it('does not remove the creature when cancelled', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', null, null, '2');
    await dmApp.creatureToolbar.selectTool('Goblin #1', 'More');
    await dmApp.menuTool.removeCreature('Goblin #1');
    await dmApp.alert.clickNo();
    await dmApp.alert.assertNotVisible();
    return DmApp.assertCreatureList(['Goblin #1', 'Goblin #2']);
  });

  it('returns focus to the remove tool when cancelled', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', null, null, '2');
    await dmApp.creatureToolbar.selectTool('Goblin #1', 'More');
    await dmApp.menuTool.removeCreature('Goblin #1');
    await dmApp.alert.clickNo();
    await dmApp.alert.assertNotVisible();
    await dmApp.creatureToolbar.assertToolMenuVisible('Goblin #1');
    await dmApp.menuTool.assertRemoveCreatureFocused('Goblin #1');
  });

  it('does not remove the creature when cancelled by keyboard', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', null, null, '2');
    await dmApp.creatureToolbar.selectTool('Goblin #1', 'More');
    await dmApp.menuTool.removeCreature('Goblin #1');
    await dmApp.alert.close();
    await dmApp.alert.assertNotVisible();
    return DmApp.assertCreatureList(['Goblin #1', 'Goblin #2']);
  });

  it('returns focus to the remove tool when cancelled by keyboard', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', null, null, '2');
    await dmApp.creatureToolbar.selectTool('Goblin #1', 'More');
    await dmApp.menuTool.removeCreature('Goblin #1');
    await dmApp.alert.close();
    await dmApp.alert.assertNotVisible();
    await dmApp.creatureToolbar.assertToolMenuVisible('Goblin #1');
    await dmApp.menuTool.assertRemoveCreatureFocused('Goblin #1');
  });

  it("is disabled if it is the creature's turn", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', '1');
    await dmApp.battleToolbar.startBattle();
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertRemoveCreatureDisabled('Goblin');
  });

  it('is disabled if the creature is selected', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', '1');
    await dmApp.creatureToolbar.selectTool('Goblin', 'Select');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    return dmApp.menuTool.assertRemoveCreatureDisabled('Goblin');
  });

  it("does not allow removing a creature to be confirmed when it is the creature's turn", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', '1');
    await dmApp.battleToolbar.startBattle();
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.removeCreature('Goblin');
    await dmApp.alert.assertNotVisible();
  });

  it('allows the battle to be restarted after the last creature is removed', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Goblin', '1');
    await dmApp.creatureToolbar.selectTool('Goblin', 'More');
    await dmApp.menuTool.removeCreature('Goblin');
    await dmApp.alert.clickYes();
    await dmApp.createCreatureForm.addCreature('Goblin 2', '1');
    await dmApp.battleToolbar.startBattle();
    return DmApp.assertCreatureList(['Goblin 2Active creature']);
  });
});

describe('More', () => {
  it('holds the Alias, Lock, Shown to Players, HP shown to Players and Remove', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.menuTool.assertMoreItems('goblin', [
      'Set alias',
      'Lock goblin',
      'goblin shown to Players',
      'goblin HP shown to Players',
      'remove goblin',
    ]);
  });
});
