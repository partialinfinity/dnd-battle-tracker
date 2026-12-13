import { vi } from 'vitest';
import DmApp from '../page-object-models/dmApp';
import random from '../../src/util/random';

vi.mock('../../src/util/random', () => ({ default: vi.fn() }));

describe('HP menu', () => {
  it('opens under the toolbar from the ▾ on the HP field', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Hit point options');
    await dmApp.creatureToolbar.assertToolMenuVisible('goblin');
  });

  it('closes when the ▾ is pressed again', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.creatureToolbar.selectTool('goblin', 'Hit point options');
    await dmApp.creatureToolbar.selectTool('goblin', 'Hit point options');
    await dmApp.creatureToolbar.assertToolMenuNotVisible('goblin');
  });

  it('still opens when the creature is selected, to down them all', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.creatureToolbar.selectTool('goblin', 'Select');
    await dmApp.creatureToolbar.selectTool('goblin', 'Hit point options');
    await dmApp.creatureToolbar.assertToolMenuVisible('goblin');
  });
});

describe('HP field', () => {
  it('damages a creature with −, without opening a menu', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '5');
    await DmApp.assertCreatureVisible('goblin', '5');
    await dmApp.creatureToolbar.assertToolMenuNotVisible('goblin');
  });

  it('heals a creature with +', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '5');
    await dmApp.hpTool.healCreature('goblin', '1');
    await DmApp.assertCreatureVisible('goblin', '6');
  });

  it('damages a creature with Enter', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.enterByKeyboard('goblin', '3');
    await DmApp.assertCreatureVisible('goblin', '7');
  });

  it('heals a creature with Shift+Enter', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.enterByKeyboard('goblin', '6');
    await dmApp.hpTool.enterByKeyboard('goblin', '2', true);
    await DmApp.assertCreatureVisible('goblin', '6');
  });

  it('rolls dice notation and says what was rolled', async () => {
    vi.mocked(random).mockReturnValueOnce(0.5).mockReturnValueOnce(0.2);
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '20');
    await dmApp.hpTool.enterByKeyboard('goblin', '2d6+3');
    await DmApp.assertCreatureVisible('goblin', '11');
    await dmApp.hpTool.assertStatus('goblin', 'Damaged 9 (2d6+3: 4+2+3)');
  });

  it('says what happened after a change', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '4');
    await dmApp.hpTool.assertStatus('goblin', 'Damaged 4');
    await dmApp.hpTool.healCreature('goblin', '2');
    await dmApp.hpTool.assertStatus('goblin', 'Healed 2');
  });

  it('clears the field after a change', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '4');
    expect(await dmApp.hpTool.findField('goblin')).toHaveValue('');
  });

  it('asks for a number or dice when given something else', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.enterByKeyboard('goblin', 'lots');
    await dmApp.hpTool.assertStatus('goblin', 'Type a number or dice, like 2d6+3');
    await DmApp.assertCreatureVisible('goblin', '10');
  });

  it('asks for Max HP first when a creature has no HP', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.hpTool.enterByKeyboard('goblin', '3');
    await dmApp.hpTool.assertStatus('goblin', 'Set Max HP in the HP menu first');
  });

  it('makes a creature unconscious when it drops to 0 HP', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '10');
    await DmApp.assertCreatureVisible('goblin', '0', null, 'Unconscious');
  });

  it('does not go below 0 HP when a creature is damaged', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '15');
    await DmApp.assertCreatureVisible('goblin', '0');
  });

  it('says a creature at 0 HP has no hit points left to lose', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '10');
    await dmApp.hpTool.damageCreature('goblin', '1');
    await dmApp.hpTool.assertStatus('goblin', 'goblin has no hit points left');
  });

  it("does not heal beyond a creature's maximum HP", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '5');
    await dmApp.hpTool.healCreature('goblin', '10');
    await DmApp.assertCreatureVisible('goblin', '10');
  });

  it('says a creature at full HP is at full hit points', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.healCreature('goblin', '1');
    await dmApp.hpTool.assertStatus('goblin', 'goblin is at full hit points');
  });

  it('is disabled if the creature is selected', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.creatureToolbar.selectTool('goblin', 'Select');
    await dmApp.creatureToolbar.asserToolDisabled('goblin', `Damage goblin`);
    await dmApp.creatureToolbar.asserToolDisabled('goblin', `Heal goblin`);
  });
});

describe('Max HP', () => {
  it('adds HP to a creature that has none', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.hpTool.setCreatureMaxHp('goblin', '10');
    await DmApp.assertCreatureVisible('goblin', '10');
  });

  it("updates a creature's max HP", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.setCreatureMaxHp('goblin', '20');
    await DmApp.assertCreatureVisible('goblin', '20');
  });

  it("updates a creature's current HP if the new max HP is less", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '5');
    await dmApp.hpTool.setCreatureMaxHp('goblin', '1');
    await DmApp.assertCreatureVisible('goblin', '1');
  });

  it('heals a damaged creature if its max HP is increased by the increased amount', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.damageCreature('goblin', '5');
    await dmApp.hpTool.setCreatureMaxHp('goblin', '20');
    await DmApp.assertCreatureVisible('goblin', '15');
  });
});

describe('Temp HP', () => {
  it('is disabled for a creature with no HP', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.hpTool.assertTempHpDisabled('goblin');
  });

  it('adds temp HP to a creature', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.setCreatureTempHp('goblin', '10');
    await dmApp.hpTool.assertHitPoints('goblin', '10 of 10 hit points, 10 temporary');
  });

  it("overrides a creature's existing temp HP", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', null, '10');
    await dmApp.hpTool.setCreatureTempHp('goblin', '10');
    await dmApp.hpTool.setCreatureTempHp('goblin', '20');
    await dmApp.hpTool.assertHitPoints('goblin', '10 of 10 hit points, 20 temporary');
  });
});
