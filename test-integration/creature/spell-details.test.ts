import { http, HttpResponse } from 'msw';
import { getByRole, getAllByRole, screen, waitFor } from '@testing-library/react';
import msw from '../mocks/server';
import DmApp from '../page-object-models/dmApp';
import { clearSrdCache } from '../../src/srd';

const SPELL = 'https://www.dnd5eapi.co/api/2024/spells/:index';

async function goblinWith(spell: string, row: 'Leveled' | 'Limited' | 'At will' = 'Leveled') {
  const dmApp = new DmApp();
  await dmApp.createCreatureForm.addCreature('goblin');
  await dmApp.spellRows.addSpell('goblin', row, spell, {
    srd: true,
    ...(row === 'Limited' ? { uses: 1 } : {}),
  });
  return dmApp;
}

describe('SRD text in a spell’s details', () => {
  it('shows what the spell does, how it is cast, and what it does from a higher slot', async () => {
    const dmApp = await goblinWith('Fireball');
    const srd = await dmApp.spellRows.findSrdText(
      await dmApp.spellRows.openDetails('goblin', 'Fireball'),
    );
    expect(srd).toHaveTextContent(
      'Evocation · Action · 150 feet · V, S, M (a ball of bat guano and sulfur) · Instantaneous',
    );
    expect(srd).toHaveTextContent('A bright streak flashes from you to a point');
    expect(srd).toHaveTextContent('Flammable objects in the area start burning.');
    expect(getByRole(srd, 'heading', { name: 'Using a Higher-Level Spell Slot' })).toBeVisible();
    expect(srd).toHaveTextContent('The damage increases by 1d6');
  });

  it('shows the SRD’s tables as tables', async () => {
    const dmApp = await goblinWith('Teleport', 'Limited');
    const srd = await dmApp.spellRows.findSrdText(
      await dmApp.spellRows.openDetails('goblin', 'Teleport'),
    );
    const table = getByRole(srd, 'table');
    expect(getAllByRole(table, 'columnheader').map((cell) => cell.textContent)).toEqual([
      'Familiarity',
      'Mishap',
      'On Target',
    ]);
    expect(getAllByRole(table, 'row')).toHaveLength(3);
    expect(srd).not.toHaveTextContent('|');
  });

  it('matches a spell with no SRD link by its name, ignoring case', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Mage');
    const srd = await dmApp.spellRows.findSrdText(
      await dmApp.spellRows.openDetails('Mage', 'Fireball'),
    );
    expect(srd).toHaveTextContent('A bright streak flashes');
  });

  it('shows the notes on how its monster casts it', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Couatl');
    const dialog = await dmApp.spellRows.openDetails('Couatl', 'Detect Evil and Good');
    await dmApp.spellRows.findSrdText(dialog);
    expect(getByRole(dialog, 'note', { name: 'From its stat block' })).toHaveTextContent(
      'Self only',
    );
  });

  it('says the SRD text is unavailable when the lookup fails, and tries again next time', async () => {
    const dmApp = await goblinWith('Fireball');
    // Adding it looked up its casting time: the lookup starts afresh.
    localStorage.clear();
    clearSrdCache();
    msw.use(http.get(SPELL, () => new HttpResponse(null, { status: 500 }), { once: true }));
    const failed = await dmApp.spellRows.findSrdText(
      await dmApp.spellRows.openDetails('goblin', 'Fireball'),
    );
    expect(failed).toHaveTextContent('The SRD text is unavailable.');
    await dmApp.spellRows.closeDetails();
    await dmApp.spellRows.useSpell('goblin', 'Fireball');
    await dmApp.spellRows.assertExpended('goblin', 'Fireball');

    const retried = await dmApp.spellRows.findSrdText(
      await dmApp.spellRows.openDetails('goblin', 'Fireball'),
    );
    expect(retried).toHaveTextContent('A bright streak flashes');
  });

  it('shows text already looked up when the SRD is out of reach', async () => {
    const dmApp = await goblinWith('Fireball');
    await dmApp.spellRows.findSrdText(await dmApp.spellRows.openDetails('goblin', 'Fireball'));
    await dmApp.spellRows.closeDetails();
    clearSrdCache();
    msw.use(http.get(SPELL, () => HttpResponse.error()));
    const srd = await dmApp.spellRows.findSrdText(
      await dmApp.spellRows.openDetails('goblin', 'Fireball'),
    );
    expect(srd).toHaveTextContent('A bright streak flashes');
  });

  it('previews the details while the mouse rests on ⓘ', async () => {
    const dmApp = await goblinWith('Fireball');
    await dmApp.spellRows.hoverDetails('goblin', 'Fireball');
    expect(await screen.findByRole('dialog', { name: 'Fireball' })).toBeVisible();
    await dmApp.spellRows.unhoverDetails('goblin', 'Fireball');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Fireball' })).toBeNull());
  });
});

describe('What is typed about a spell', () => {
  it('shows first, alongside the SRD text', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Fireball', {
      srd: true,
      description: 'Only at the bridge.',
    });
    const dialog = await dmApp.spellRows.openDetails('goblin', 'Fireball');
    await dmApp.spellRows.findSrdText(dialog);
    expect(dialog).toHaveTextContent(/Only at the bridge\..*A bright streak flashes/);
  });

  it('is all a homebrew spell shows, with nothing said of the SRD', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.spellRows.addSpell('goblin', 'At will', 'Bramble', {
      description: 'Thorns sprout.',
    });
    const dialog = await dmApp.spellRows.openDetails('goblin', 'Bramble');
    const srd = await dmApp.spellRows.findSrdText(dialog);
    expect(dialog).toHaveTextContent('Thorns sprout.');
    expect(srd).toBeEmptyDOMElement();
  });

  it('is changed in Change, and taken away when left blank', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await dmApp.spellRows.addSpell('goblin', 'At will', 'Bramble', { description: 'Thorns.' });
    await dmApp.spellRows.changeSpell('goblin', 'Bramble', { description: 'Vines.' });
    await dmApp.spellRows.assertDetails('goblin', 'Bramble', 'Vines.');
    await dmApp.spellRows.changeSpell('goblin', 'Bramble', { description: '' });
    const dialog = await dmApp.spellRows.openDetails('goblin', 'Bramble');
    expect(dialog).not.toHaveTextContent('Vines.');
  });

  it('takes at most 1,000 characters', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    const dialog = await dmApp.spellRows.openAdd('goblin', 'At will');
    expect(getByRole(dialog, 'textbox', { name: 'Custom Description (Optional)' })).toHaveAttribute(
      'maxlength',
      '1000',
    );
  });
});
