import DmApp from '../page-object-models/dmApp';
import defaultState from '../../test/fixtures/battle';

async function caster() {
  const dmApp = new DmApp();
  await dmApp.createCreatureForm.addCreature('goblin');
  await dmApp.creatureToolbar.selectTool('goblin', 'Spellcasting');
  return dmApp;
}

describe('Spell pips on the card', () => {
  it('shows none for a Creature without spellcasting', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    dmApp.spellcastingTool.assertNoPips('goblin');
  });

  it('shows none once every level is set back to no slots', async () => {
    const dmApp = await caster();
    await dmApp.spellcastingTool.setSlots('goblin', '1st', 1);
    await dmApp.spellcastingTool.step('goblin', '1st-level slots', 'Fewer');
    dmApp.spellcastingTool.assertNoPips('goblin');
  });

  it("shows a level's slots, all available", async () => {
    const dmApp = await caster();
    await dmApp.spellcastingTool.setSlots('goblin', '1st', 4);
    await dmApp.spellcastingTool.assertPips('goblin', '1st-level slot', 4, 0);
  });

  it('uses a slot with one tap, and restores it with another', async () => {
    const dmApp = await caster();
    await dmApp.spellcastingTool.setSlots('goblin', '2nd', 3);
    await dmApp.spellcastingTool.tapPip('goblin', '2nd-level slot 1 of 3, available');
    await dmApp.spellcastingTool.assertPips('goblin', '2nd-level slot', 2, 1);
    await dmApp.spellcastingTool.tapPip('goblin', '2nd-level slot 3 of 3, spent');
    await dmApp.spellcastingTool.assertPips('goblin', '2nd-level slot', 3, 0);
  });

  it('uses and restores a per-day spell', async () => {
    const dmApp = await caster();
    await dmApp.spellcastingTool.addSpell('goblin', 'Fireball');
    await dmApp.spellcastingTool.setSpellUses('goblin', 'Fireball', 2);
    await dmApp.spellcastingTool.assertPips('goblin', 'Fireball use', 2, 0);
    await dmApp.spellcastingTool.tapPip('goblin', 'Fireball use 1 of 2, available');
    await dmApp.spellcastingTool.assertPips('goblin', 'Fireball use', 1, 1);
    await dmApp.spellcastingTool.tapPip('goblin', 'Fireball use 2 of 2, spent');
    await dmApp.spellcastingTool.assertPips('goblin', 'Fireball use', 2, 0);
  });

  it('spends fewer slots when the total drops below those used', async () => {
    const dmApp = await caster();
    await dmApp.spellcastingTool.setSlots('goblin', '1st', 2);
    await dmApp.spellcastingTool.tapPip('goblin', '1st-level slot 1 of 2, available');
    await dmApp.spellcastingTool.tapPip('goblin', '1st-level slot 1 of 2, available');
    await dmApp.spellcastingTool.step('goblin', '1st-level slots', 'Fewer');
    await dmApp.spellcastingTool.assertPips('goblin', '1st-level slot', 0, 1);
  });

  it("shows an SRD monster's spells as soon as it is added", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Mage');
    await dmApp.spellcastingTool.assertPips('Mage', 'Fireball use', 2, 0);
    await dmApp.spellcastingTool.assertPips('Mage', 'Counterspell / Shield use', 3, 0);
  });

  it('loads a battle saved in save format 5 with the same pips', async () => {
    globalThis.localStorage.setItem(
      'battle',
      JSON.stringify({
        ...defaultState,
        battleTrackerVersion: __APP_VERSION__,
        saveFormatVersion: 5,
        creatures: [
          {
            ...defaultState.creatures[0],
            totalSpellSlots: { '1st': 3, '3rd': 2 },
            usedSpellSlots: { '1st': 1, '3rd': 2 },
            spells: {
              fireball: { label: 'Fireball', total: 2, used: 1 },
              light: { label: 'Light' },
            },
          },
        ],
      }),
    );
    const dmApp = new DmApp();
    const { name } = defaultState.creatures[0];
    await dmApp.spellcastingTool.assertPips(name, '1st-level slot', 2, 1);
    await dmApp.spellcastingTool.assertPips(name, '3rd-level slot', 0, 2);
    await dmApp.spellcastingTool.assertPips(name, 'Fireball use', 1, 1);
    await dmApp.creatureToolbar.selectTool(name, 'Spellcasting');
    await dmApp.spellcastingTool.assertSlots(name, '1st', 3);
    await dmApp.spellcastingTool.assertSpells(name, ['Fireball', 'Light']);
    await dmApp.spellcastingTool.assertSpellUses(name, 'Fireball', 2);
    await dmApp.spellcastingTool.assertSpellUses(name, 'Light', 0);
    globalThis.localStorage.removeItem('battle');
  });
});
