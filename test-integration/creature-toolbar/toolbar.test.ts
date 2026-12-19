import DmApp from '../page-object-models/dmApp';

// The toolbar's controls, in order. Tabbing into it lands in the HP field.
const tools = (name: string) => [
  `Damage ${name}`,
  'Hit points',
  `Heal ${name}`,
  'Hit point options',
  'Conditions',
  'Notes',
  'More',
];

describe('Creature toolbar', () => {
  test('a creature has a toolbar', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.assertToolbarVisible('goblin');
  });

  it('has the HP field, Conditions, Notes and More, and no Spellcasting', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    for (const tool of tools('goblin')) {
      await dmApp.creatureToolbar.assertToolVisible('goblin', tool);
    }
    await dmApp.creatureToolbar.assertNoTool('goblin', 'Spellcasting');
  });

  it('has a select checkbox on the card', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.selectTool.assertNotPressed('goblin');
  });
});

describe('Creature toolbar navigation', () => {
  it('does not focus any toolbar control when a creature is added', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    for (const tool of tools('goblin')) {
      await dmApp.creatureToolbar.assertToolNotFocused('goblin', tool);
    }
  });

  it('makes only the HP field tabable when a creature is added', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.assertOnlyTabable(tools('goblin'), 'goblin', 'Hit points');
  });

  it('moves the tab index to the control used', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Notes');
    await dmApp.creatureToolbar.assertOnlyTabable(tools('goblin'), 'goblin', 'Notes');
  });

  it('allows the controls to be navigated forwards with the keyboard', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Hit point options');
    await dmApp.creatureToolbar.navigate('goblin', 2);
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'Notes');
  });

  it('moves the tab index to the control navigated to', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Hit point options');
    await dmApp.creatureToolbar.navigate('goblin', 2);
    await dmApp.creatureToolbar.assertOnlyTabable(tools('goblin'), 'goblin', 'Notes');
  });

  it('wraps navigation when navigating forwards with the keyboard', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.creatureToolbar.navigate('goblin', 1);
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'Damage goblin');
  });

  it('allows the controls to be navigated backwards with the keyboard', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Conditions');
    await dmApp.creatureToolbar.navigate('goblin', 2, false);
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'Heal goblin');
  });

  it('wraps navigation when navigating backwards with the keyboard', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.user.click(await dmApp.creatureToolbar.findTool('goblin', 'Damage goblin'));
    await dmApp.creatureToolbar.navigate('goblin', 1, false);
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'More');
  });

  it('moves through the HP field when it is empty', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.user.click(await dmApp.creatureToolbar.findTool('goblin', 'Hit points'));
    await dmApp.creatureToolbar.navigate('goblin', 1);
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'Heal goblin');
  });

  it('leaves the arrow keys to the HP field when something is typed in it', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.enterAmount('goblin', '12');
    await dmApp.creatureToolbar.navigate('goblin', 1);
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'Hit points');
  });

  it('navigates to the first control when the home key is pressed', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Notes');
    await dmApp.creatureToolbar.navigateHome('goblin');
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'Damage goblin');
  });

  it('navigates to the last control when the end key is pressed', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Notes');
    await dmApp.creatureToolbar.navigateEnd('goblin');
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'More');
  });

  it("navigates two creature's toolbars independently", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.selectTool('goblin 2', 'Conditions');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'Conditions');
    await dmApp.creatureToolbar.navigate('goblin 1', 1);
    await dmApp.creatureToolbar.assertToolNotFocused('goblin 2', 'Notes');
    await dmApp.creatureToolbar.assertToolFocused('goblin 1', 'Notes');
  });
  it('does not open the tool menu when navigating', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.navigate('goblin', 1);
    await dmApp.creatureToolbar.assertToolMenuNotVisible('goblin');
  });

  it('does not open the tool menu when no tool is selected', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.assertToolMenuNotVisible('goblin');
  });

  it('closes the tool menu when the toolbar loses focus', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.creatureToolbar.assertToolMenuNotVisible('goblin');
  });

  it('closes the tool menu via the keyboard shortcut', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.creatureToolbar.closeToolbarByKeyboard('goblin');
    await dmApp.creatureToolbar.assertToolMenuNotVisible('goblin');
  });

  it('returns focus to the toolbar if the tool menu is closed via the keyboard shortcut', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.menuTool.lockCreature('goblin');
    await dmApp.creatureToolbar.closeToolbarByKeyboard('goblin');
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'More');
  });

  it('maintains the latest button focus if the tool menu is closed via the keyboard shortcut', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'More');
    await dmApp.menuTool.lockCreature('goblin');
    await dmApp.creatureToolbar.closeToolbarByKeyboard('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Hit point options');
    await dmApp.creatureToolbar.closeToolbarByKeyboard('goblin');
    await dmApp.creatureToolbar.assertToolFocused('goblin', 'Hit point options');
  });

  it('allows the notes dropdown to be closed without closing the tool menu', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Notes');
    await dmApp.creatureToolbar.addNote('goblin', 'note 1');
    await dmApp.creatureToolbar.openNotes('goblin');
    await dmApp.creatureToolbar.closeNotesByKeyboard('goblin');
    await dmApp.creatureToolbar.assertToolMenuVisible('goblin');
  });
});
