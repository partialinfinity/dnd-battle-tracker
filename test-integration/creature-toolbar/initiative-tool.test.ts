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

  it('is blocked if the creature is selected', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.creatureToolbar.selectTool('goblin', 'Select');
    await dmApp.initiativeTool.assertDisabled('goblin');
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

describe('Tie breaker, in More', () => {
  it('sets the initiative order of two creatures with the same initiative', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1');
    await dmApp.initiativeTool.setTieBreaker('goblin 1', '1');
    await dmApp.initiativeTool.setTieBreaker('goblin 2', '2');
    await dmApp.battleToolbar.startBattle();
    await DmApp.assertCreatureList(['goblin 2Active creature', 'goblin 1']);
  });

  it('orders a creature with a tie breaker above a creature without one', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '1');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1');
    await dmApp.initiativeTool.setTieBreaker('goblin 2', '2');
    await dmApp.battleToolbar.startBattle();
    await DmApp.assertCreatureList(['goblin 2Active creature', 'goblin 1']);
  });

  it('does nothing for two creatures with different initiative', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '2');
    await dmApp.createCreatureForm.addCreature('goblin 2', '1');
    await dmApp.initiativeTool.setTieBreaker('goblin 1', '1');
    await dmApp.initiativeTool.setTieBreaker('goblin 2', '2');
    await dmApp.battleToolbar.startBattle();
    await DmApp.assertCreatureList(['goblin 1Active creature', 'goblin 2']);
  });
});
