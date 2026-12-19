import { http, HttpResponse } from 'msw';
import msw from '../mocks/server';
import DmApp from '../page-object-models/dmApp';
import { maxSpellSlots, maxSpellsPerDay } from '../../src/domain/spellcasting';
import type { SpellLevel } from '../../src/domain/types';

const levels = Object.keys(maxSpellSlots) as SpellLevel[];

async function openSpellcasting(name: string, addAs?: 'srd') {
  const dmApp = new DmApp();
  if (addAs === 'srd') await dmApp.createCreatureForm.addSrdCreature(name);
  else await dmApp.createCreatureForm.addCreature(name);
  await dmApp.creatureToolbar.selectTool(name, 'Spellcasting');
  return dmApp;
}

describe('Spell slots', () => {
  it('has a stepper for each level, starting at none', async () => {
    const dmApp = await openSpellcasting('goblin');
    for (const level of levels) {
      await dmApp.spellcastingTool.assertSlots('goblin', level, 0);
      await dmApp.spellcastingTool.assertStepperBounds('goblin', `${level}-level slots`, {
        fewer: false,
        more: true,
      });
    }
  });

  it('sets the slots for a level', async () => {
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.setSlots('goblin', '2nd', 2);
    await dmApp.spellcastingTool.assertSlots('goblin', '2nd', 2);
    await dmApp.spellcastingTool.step('goblin', '2nd-level slots', 'Fewer');
    await dmApp.spellcastingTool.assertSlots('goblin', '2nd', 1);
  });

  it.each(levels)('stops at the most %s-level slots a creature can have', async (level) => {
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.setSlots('goblin', level, maxSpellSlots[level]);
    await dmApp.spellcastingTool.assertSlots('goblin', level, maxSpellSlots[level]);
    await dmApp.spellcastingTool.assertStepperBounds('goblin', `${level}-level slots`, {
      fewer: true,
      more: false,
    });
  });
});

describe('Spells per day', () => {
  it('has no spells to begin with', async () => {
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.assertSpells('goblin', []);
  });

  it('adds a spell, with a stepper for its uses per day', async () => {
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.addSpell('goblin', 'Fireball');
    await dmApp.spellcastingTool.assertSpells('goblin', ['Fireball']);
    await dmApp.spellcastingTool.setSpellUses('goblin', 'Fireball', 2);
    await dmApp.spellcastingTool.assertSpellUses('goblin', 'Fireball', 2);
  });

  it('stops at the most uses per day', async () => {
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.addSpell('goblin', 'Fireball');
    await dmApp.spellcastingTool.setSpellUses('goblin', 'Fireball', maxSpellsPerDay);
    await dmApp.spellcastingTool.assertStepperBounds('goblin', 'Fireball uses per day', {
      fewer: true,
      more: false,
    });
  });

  it('keeps a spell set back to no uses per day, without its pips', async () => {
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.addSpell('goblin', 'Fireball');
    await dmApp.spellcastingTool.setSpellUses('goblin', 'Fireball', 2);
    await dmApp.spellcastingTool.step('goblin', 'Fireball uses per day', 'Fewer', 2);
    await dmApp.spellcastingTool.assertSpells('goblin', ['Fireball']);
    await dmApp.spellcastingTool.assertSpellUses('goblin', 'Fireball', 0);
    dmApp.spellcastingTool.assertNoPips('goblin');
  });

  it('keeps at least 1 use for spells that share them', async () => {
    const dmApp = await openSpellcasting('Mage', 'srd');
    await dmApp.spellcastingTool.step('Mage', 'Counterspell / Shield uses per day', 'Fewer', 2);
    await dmApp.spellcastingTool.assertSpellUses('Mage', 'Counterspell / Shield', 1);
    await dmApp.spellcastingTool.assertStepperBounds('Mage', 'Counterspell / Shield uses per day', {
      fewer: false,
      more: true,
    });
  });

  it('prefills the spells of an SRD monster', async () => {
    const dmApp = await openSpellcasting('Couatl', 'srd');
    await dmApp.spellcastingTool.assertSpells('Couatl', ['Bless', 'Dream']);
    await dmApp.spellcastingTool.assertSpellUses('Couatl', 'Bless', 3);
    await dmApp.spellcastingTool.assertSpellUses('Couatl', 'Dream', 1);
  });

  it('gives spells that share their uses one counter', async () => {
    const dmApp = await openSpellcasting('Mage', 'srd');
    await dmApp.spellcastingTool.assertSpells('Mage', ['Fireball', 'Counterspell / Shield']);
    await dmApp.spellcastingTool.assertSpellUses('Mage', 'Counterspell / Shield', 3);
  });
});

describe('SRD spell search', () => {
  it('adds an SRD spell', async () => {
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.addSrdSpell('goblin', 'Acid Arrow');
    await dmApp.spellcastingTool.assertSpells('goblin', ['Acid Arrow']);
  });

  it('filters the SRD spell list by the search term', async () => {
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.searchSrdSpell('goblin', 'Acid');
    await dmApp.spellcastingTool.assertSrdSpell('goblin', 'Acid Arrow');
    await dmApp.spellcastingTool.assertSrdSpell('goblin', 'Acid Splash');
    await dmApp.spellcastingTool.assertNotSrdSpell('goblin', 'Aid');
  });

  it('displays no spells if they do not include a name', async () => {
    msw.use(
      http.get('https://www.dnd5eapi.co/api/2024/spells', () =>
        HttpResponse.json({ results: [{}] }),
      ),
    );
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.searchSrdSpell('goblin', 'Acid Arrow');
    await dmApp.spellcastingTool.assertNoSrdSpells('goblin');
  });

  it('displays no spells if the response is malformed', async () => {
    msw.use(
      http.get('https://www.dnd5eapi.co/api/2024/spells', () => new HttpResponse('malformed')),
    );
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.searchSrdSpell('goblin', 'Acid Arrow');
    await dmApp.spellcastingTool.assertNoSrdSpells('goblin');
  });

  it('displays no spells if there was an error fetching them', async () => {
    msw.use(
      http.get(
        'https://www.dnd5eapi.co/api/2024/spells',
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const dmApp = await openSpellcasting('goblin');
    await dmApp.spellcastingTool.searchSrdSpell('goblin', 'Acid Arrow');
    await dmApp.spellcastingTool.assertNoSrdSpells('goblin');
  });
});
