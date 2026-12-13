import { vi } from 'vitest';
import DmApp from '../page-object-models/dmApp';
import random from '../../src/util/random';

vi.mock('../../src/util/random', () => ({ default: vi.fn() }));

describe('AC chip', () => {
  it('shows a creature without AC as not set', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.acTool.assertAc('goblin', 'not set');
  });

  it('adds AC to a creature that has none', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.acTool.setCreatureAc('goblin', '10');
    await dmApp.acTool.assertAc('goblin', '10');
  });

  it("updates a creature's AC", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, null, null, null, null, '10');
    await dmApp.acTool.setCreatureAc('goblin', '20');
    await DmApp.assertCreatureVisible('goblin', null, '20');
  });

  it('commits when the input loses focus', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, null, null, null, null, '10');
    await dmApp.acTool.setCreatureAc('goblin', '14', 'blur');
    await dmApp.acTool.assertAc('goblin', '14');
  });

  it('keeps the AC when Escape cancels the edit', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, null, null, null, null, '10');
    await dmApp.acTool.setCreatureAc('goblin', '14', 'Escape');
    await dmApp.acTool.assertAc('goblin', '10');
  });

  it('rolls dice', async () => {
    vi.mocked(random).mockReturnValue(0.5);
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.acTool.setCreatureAc('goblin', '1d6+10');
    await dmApp.acTool.assertAc('goblin', '14');
  });

  it('ignores something that is not a number', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, null, null, null, null, '10');
    await dmApp.acTool.setCreatureAc('goblin', 'abc');
    await dmApp.acTool.assertAc('goblin', '10');
  });

  it('still edits while the creature is selected', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Select');
    await dmApp.acTool.setCreatureAc('goblin', '13');
    await dmApp.acTool.assertAc('goblin', '13');
  });
});
