import DmApp from '../page-object-models/dmApp';
import random from '../../src/util/random';

vi.mock('../../src/util/random');

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(random).mockReturnValue(0.999999);
});

describe('Init chip', () => {
  it("shows a creature's initiative", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '7');
    await dmApp.initiativeTool.assertInitiative('goblin', '7');
  });

  it("is blocked on the Active Creature's card", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.battleToolbar.startBattle();
    await dmApp.initiativeTool.assertDisabled('goblin');
  });

  it("doesn't edit the Active Creature's initiative", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.battleToolbar.startBattle();
    await dmApp.user.click(await dmApp.initiativeTool.findChip('goblin'));
    await dmApp.initiativeTool.assertInitiative('goblin', '1');
  });

  it('still edits while the creature is selected, in round 0', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.creatureToolbar.selectTool('goblin', 'Select');
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '12');
    await dmApp.initiativeTool.assertInitiative('goblin', '12');
  });

  it('still edits while the creature is selected, once the battle has started', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.createCreatureForm.addCreature('ogre', '20');
    await dmApp.battleToolbar.startBattle();
    await dmApp.creatureToolbar.selectTool('goblin', 'Select');
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '12');
    await dmApp.initiativeTool.assertInitiative('goblin', '12');
  });

  it("sets a creature's initiative", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.initiativeTool.setCreatureInitiative('goblin 1', '1');
    await dmApp.initiativeTool.setCreatureInitiative('goblin 2', '2');
    await dmApp.battleToolbar.startBattle();
    await DmApp.assertCreatureList(['goblin 2Active creature', 'goblin 1']);
  });

  it('commits when the input loses focus', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '3');
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '12', 'blur');
    await dmApp.initiativeTool.assertInitiative('goblin', '12');
  });

  it('keeps the initiative when Escape cancels the edit', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '3');
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '12', 'Escape');
    await dmApp.initiativeTool.assertInitiative('goblin', '3');
  });

  it('rolls dice', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '1d20+2');
    await dmApp.initiativeTool.assertInitiative('goblin', '22');
  });

  it("allows a creature's initiative to be updated before the battle is started", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '2');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1');
    await dmApp.initiativeTool.setCreatureInitiative('goblin 2', '3');
    await dmApp.battleToolbar.startBattle();
    await DmApp.assertCreatureList(['goblin 2Active creature', 'goblin 1']);
  });

  it("allows a creature's rolled initiative to be updated before the battle is started", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1d20');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1d20');
    await dmApp.initiativeTool.setCreatureInitiative('goblin 2', '21');
    await dmApp.battleToolbar.startBattle();
    await DmApp.assertCreatureList(['goblin 2Active creature', 'goblin 1']);
  });

  it("allows a creature's initiative to be updated if it is not their turn", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '2');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1');
    await dmApp.battleToolbar.startBattle();
    await dmApp.initiativeTool.setCreatureInitiative('goblin 2', '3');
    await dmApp.battleToolbar.nextTurn();
    await DmApp.assertCreatureList(['goblin 2Active creature', 'goblin 1']);
  });
});

describe('Initiative in round 0', () => {
  it('is a field on each card, marked while it is missing', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.initiativeTool.assertMissing('goblin');
  });

  it("shows a monster's modifier as the field's placeholder", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.initiativeTool.assertPlaceholder('goblin', 'd20');
  });

  it('re-sorts the list when initiative is entered', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '5');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.initiativeTool.setCreatureInitiative('goblin 2', '9');
    await DmApp.assertCreatureList(['goblin 2', 'goblin 1']);
    await dmApp.initiativeTool.assertInitiative('goblin 2', '9');
  });

  it.each(['Enter', 'Tab'] as const)(
    '%s commits and moves focus to the next Creature missing initiative',
    async (key) => {
      const dmApp = new DmApp();
      await dmApp.createCreatureForm.addCreature('goblin 1');
      await dmApp.createCreatureForm.addCreature('goblin 2');
      await dmApp.createCreatureForm.addCreature('goblin 3', '4');
      await dmApp.initiativeTool.setCreatureInitiative('goblin 1', '2', key);
      await dmApp.initiativeTool.assertFieldFocused('goblin 2');
      await dmApp.initiativeTool.typeInitiative('1d20+3', key);
      await dmApp.initiativeTool.assertInitiative('goblin 2', '23');
      await DmApp.assertCreatureList(['goblin 2', 'goblin 3', 'goblin 1']);
    },
  );

  it('moves focus to Start once no initiative is missing', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.initiativeTool.setCreatureInitiative('goblin 1', '2');
    await dmApp.initiativeTool.typeInitiative('3', 'Tab');
    await dmApp.battleToolbar.assertStartFocused();
    await dmApp.battleToolbar.assertStartMissing(0);
  });

  it('keeps focus on a field holding something that is not a number or dice', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.initiativeTool.setCreatureInitiative('goblin 1', 'soon');
    await dmApp.initiativeTool.assertFieldFocused('goblin 1');
    await dmApp.battleToolbar.assertStartMissing(2);
  });
});

describe('Initiative strip', () => {
  it('counts the Creatures with initiative', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '5');
    await dmApp.createCreatureForm.addCreature('goblin 2');
    await dmApp.initiativeTool.assertStripCount(1, 2);
    await dmApp.initiativeTool.setCreatureInitiative('goblin 2', '9');
    await dmApp.initiativeTool.assertStripCount(2, 2);
  });

  it('is gone once the battle starts', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '5');
    await dmApp.battleToolbar.startBattle();
    await dmApp.initiativeTool.assertNoStrip();
  });

  it("rolls the rest with each monster's modifier, then moves focus to Start", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.selectSrdCreature('Goblin');
    await dmApp.createCreatureForm.clearInitiative();
    await dmApp.createCreatureForm.submitCreature();
    await dmApp.createCreatureForm.addCreature('Wellby');
    // The Goblin's Dexterity of 14 gives +2.
    await dmApp.initiativeTool.assertPlaceholder('Goblin', '+2');
    await dmApp.initiativeTool.rollTheRest();
    await dmApp.initiativeTool.assertInitiative('Goblin', '22');
    await dmApp.initiativeTool.assertMissing('Wellby');
    await dmApp.initiativeTool.assertStripCount(1, 2);
    await dmApp.battleToolbar.assertStartFocused();
  });

  it('has nothing to roll for Creatures without a modifier', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('Wellby');
    await dmApp.initiativeTool.assertRollTheRestDisabled();
  });
});

describe('Ties', () => {
  it('shows TIE with ↑/↓ on tied cards, the edge buttons disabled', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '7');
    await dmApp.createCreatureForm.addCreature('goblin 2', '7');
    await dmApp.createCreatureForm.addCreature('goblin 3', '7');
    await dmApp.createCreatureForm.addCreature('ogre', '3');
    await dmApp.initiativeTool.assertTie('goblin 1', { up: false, down: true });
    await dmApp.initiativeTool.assertTie('goblin 2', { up: true, down: true });
    await dmApp.initiativeTool.assertTie('goblin 3', { up: true, down: false });
    await dmApp.initiativeTool.assertNoTie('ogre');
  });

  it('↑ and ↓ swap a Creature with its neighbour in the tie', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '7');
    await dmApp.createCreatureForm.addCreature('goblin 2', '7');
    await dmApp.createCreatureForm.addCreature('goblin 3', '7');
    await dmApp.initiativeTool.moveInTie('goblin 3', 'up');
    await DmApp.assertCreatureList(['goblin 1', 'goblin 3', 'goblin 2']);
    await dmApp.initiativeTool.moveInTie('goblin 1', 'down');
    await DmApp.assertCreatureList(['goblin 3', 'goblin 1', 'goblin 2']);
  });

  it('keeps the order chosen when the battle starts', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1');
    await dmApp.initiativeTool.moveInTie('goblin 2', 'up');
    await dmApp.battleToolbar.startBattle();
    await DmApp.assertCreatureList(['goblin 2Active creature', 'goblin 1']);
  });

  it('resolves ties once the battle has started too', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1');
    await dmApp.battleToolbar.startBattle();
    await dmApp.initiativeTool.moveInTie('goblin 2', 'up');
    await DmApp.assertCreatureList(['goblin 2', 'goblin 1Active creature']);
  });

  it('shows no TIE for Creatures with different initiative', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '2');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1');
    await dmApp.initiativeTool.assertNoTie('goblin 1');
    await dmApp.initiativeTool.assertNoTie('goblin 2');
  });
});
