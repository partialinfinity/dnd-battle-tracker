import { http, HttpResponse } from 'msw';
import {
  findByRole,
  findByText,
  getAllByRole,
  getByRole,
  queryByRole,
  screen,
} from '@testing-library/react';
import msw from '../mocks/server';
import DmApp from '../page-object-models/dmApp';
import defaultState from '../../test/fixtures/battle';
import { maxSpellSlots } from '../../src/domain/spellcasting';
import type { SpellLevel } from '../../src/domain/types';

const levels = Object.keys(maxSpellSlots) as SpellLevel[];

async function goblin() {
  const dmApp = new DmApp();
  await dmApp.createCreatureForm.addCreature('goblin');
  return dmApp;
}

describe('Spell rows on the card', () => {
  it('shows none for a Creature without spells', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.assertNoSpells('goblin');
  });

  it("shows an SRD monster's spells in their rows as soon as it is added", async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Mage');
    await dmApp.spellRows.assertRow('Mage', 'Limited', ['Fireball', 'Counterspell', 'Shield']);
    await dmApp.spellRows.assertPips('Mage', 'Fireball use', 2, 0);
    await dmApp.spellRows.assertPips('Mage', 'Counterspell / Shield use', 3, 0);
    await dmApp.spellRows.assertRow('Mage', 'At will', ['Mage Hand']);
    await dmApp.spellRows.assertNoRow('Mage', 'Slots');
  });

  it('fills levels from the SRD monster', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Mage');
    await dmApp.spellRows.assertDetails('Mage', 'Counterspell', '3rd level');
  });

  it('loads a battle saved in save format 5 into the rows', async () => {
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
    await dmApp.spellRows.assertPips(name, '1st-level slot', 2, 1);
    await dmApp.spellRows.assertPips(name, '3rd-level slot', 0, 2);
    await dmApp.spellRows.assertPips(name, 'Fireball use', 1, 1);
    // A spell with no count, from a Creature with slots, is a slot spell with no level.
    await dmApp.spellRows.assertRow(name, 'Slots', ['Light']);
    globalThis.localStorage.removeItem('battle');
  });
});

describe('Slots per level', () => {
  it('has a stepper for each level in the Slots panel, starting at none', async () => {
    const dmApp = await goblin();
    for (const level of levels) {
      await dmApp.spellRows.assertSlotsStepper('goblin', level, 0, { fewer: false, more: true });
    }
  });

  it("shows a level's slots, all available", async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.setSlots('goblin', '1st', 4);
    await dmApp.spellRows.assertPips('goblin', '1st-level slot', 4, 0);
  });

  it.each(levels)('stops at the most %s-level slots a creature can have', async (level) => {
    const dmApp = await goblin();
    await dmApp.spellRows.setSlots('goblin', level, maxSpellSlots[level]);
    await dmApp.spellRows.assertSlotsStepper('goblin', level, maxSpellSlots[level], {
      fewer: true,
      more: false,
    });
  });

  it('removes a level set back to none', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.setSlots('goblin', '1st', 1);
    await dmApp.spellRows.stepSlots('goblin', '1st', 'Fewer');
    await dmApp.spellRows.assertNoSpells('goblin');
  });

  it('keeps a slot for a level with spells', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Fireball', { srd: true });
    await dmApp.spellRows.assertSlotsStepper('goblin', '3rd', 1, { fewer: false, more: true });
  });

  it('uses a slot with one tap of its dot, and restores it with another', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.setSlots('goblin', '2nd', 3);
    await dmApp.spellRows.tapPip('goblin', '2nd-level slot 1 of 3, available');
    await dmApp.spellRows.assertPips('goblin', '2nd-level slot', 2, 1);
    await dmApp.spellRows.tapPip('goblin', '2nd-level slot 3 of 3, spent');
    await dmApp.spellRows.assertPips('goblin', '2nd-level slot', 3, 0);
  });

  it('spends fewer slots when the total drops below those used', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.setSlots('goblin', '1st', 2);
    await dmApp.spellRows.tapPip('goblin', '1st-level slot 1 of 2, available');
    await dmApp.spellRows.tapPip('goblin', '1st-level slot 1 of 2, available');
    await dmApp.spellRows.stepSlots('goblin', '1st', 'Fewer');
    await dmApp.spellRows.assertPips('goblin', '1st-level slot', 0, 1);
  });
});

describe('Casting by name', () => {
  async function caster() {
    const dmApp = await goblin();
    // Adding Fireball gives the 3rd level a slot: one more makes 2.
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Fireball', { srd: true });
    await dmApp.spellRows.setSlots('goblin', '3rd', 1);
    return dmApp;
  }

  async function mage() {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Mage');
    return dmApp;
  }

  it('casts a slot spell by its name, from a slot of its level, and Undo puts it back', async () => {
    const dmApp = await caster();
    await dmApp.spellRows.useSpell('goblin', 'Fireball');
    await dmApp.spellRows.assertPips('goblin', '3rd-level slot', 1, 1);
    await dmApp.spellRows.assertUndoLine('goblin', 'Used a 3rd-level slot: Fireball');
    await dmApp.spellRows.undo('goblin');
    await dmApp.spellRows.assertPips('goblin', '3rd-level slot', 2, 0);
    await dmApp.spellRows.assertNoUndoLine('goblin');
  });

  it('shows a slot spell expended once its level is spent', async () => {
    const dmApp = await caster();
    await dmApp.spellRows.useSpell('goblin', 'Fireball');
    await dmApp.spellRows.assertExpended('goblin', 'Fireball', false);
    await dmApp.spellRows.useSpell('goblin', 'Fireball');
    await dmApp.spellRows.assertExpended('goblin', 'Fireball');
    await dmApp.spellRows.useSpell('goblin', 'Fireball');
    await dmApp.spellRows.assertPips('goblin', '3rd-level slot', 0, 2);
  });

  it('upcasts by tapping a dot of a higher level', async () => {
    const dmApp = await caster();
    await dmApp.spellRows.setSlots('goblin', '5th', 1);
    await dmApp.spellRows.tapPip('goblin', '5th-level slot 1 of 1, available');
    await dmApp.spellRows.assertPips('goblin', '5th-level slot', 0, 1);
    await dmApp.spellRows.assertUndoLine('goblin', 'Used a 5th-level slot');
  });

  it('uses a Limited Use by its name, and Undo restores it', async () => {
    const dmApp = await mage();
    await dmApp.spellRows.useSpell('Mage', 'Shield');
    await dmApp.spellRows.assertPips('Mage', 'Counterspell / Shield use', 2, 1);
    await dmApp.spellRows.assertUndoLine('Mage', 'Used Shield');
    await dmApp.spellRows.undo('Mage');
    await dmApp.spellRows.assertPips('Mage', 'Counterspell / Shield use', 3, 0);
  });

  it('uses and restores a Limited Use by its diamonds', async () => {
    const dmApp = await mage();
    await dmApp.spellRows.tapPip('Mage', 'Fireball use 1 of 2, available');
    await dmApp.spellRows.assertPips('Mage', 'Fireball use', 1, 1);
    await dmApp.spellRows.tapPip('Mage', 'Fireball use 2 of 2, spent');
    await dmApp.spellRows.assertPips('Mage', 'Fireball use', 2, 0);
  });

  it('clears the Undo line when the turn moves', async () => {
    const dmApp = await caster();
    await dmApp.spellRows.useSpell('goblin', 'Fireball');
    await dmApp.initiativeTool.setCreatureInitiative('goblin', '12');
    await dmApp.battleToolbar.startBattle();
    await dmApp.spellRows.assertNoUndoLine('goblin');
  });
});

describe('Adding spells', () => {
  it('adds a homebrew 1/day spell as typed', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Limited', 'Shadow Lash', { uses: 1 });
    await dmApp.spellRows.assertRow('goblin', 'Limited', ['Shadow Lash']);
    await dmApp.spellRows.assertPips('goblin', 'Shadow Lash use', 1, 0);
    await dmApp.spellRows.assertDetails('goblin', 'Shadow Lash', '1/day');
  });

  it('adds a Recharge', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Limited', 'Web', {
      limit: 'Recharge',
      rechargeFrom: '5',
    });
    await dmApp.spellRows.assertDetails('goblin', 'Web', 'Recharge 5–6');
  });

  it('adds an at will spell, whose name opens its details', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'At will', 'Light', { srd: true });
    await dmApp.spellRows.assertRow('goblin', 'At will', ['Light']);
    await dmApp.spellRows.assertDetails('goblin', 'Light', 'At will');
  });

  it("fills an SRD spell's level", async () => {
    const dmApp = await goblin();
    const dialog = await dmApp.spellRows.searchSrdSpell('goblin', 'Limited', 'Acid Arrow');
    await dmApp.spellRows.assertSrdSpell(dialog, 'Acid Arrow');
    await dmApp.user.click(await findOption(dialog, 'Acid Arrow'));
    await dmApp.spellRows.assertLevel(dialog, '2nd');
  });

  it('puts a cantrip added to Slots at will', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Light', { srd: true });
    await dmApp.spellRows.assertRow('goblin', 'At will', ['Light']);
    await dmApp.spellRows.assertNoRow('goblin', 'Slots');
  });

  it('lists a slot spell with no level apart from the levels', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Bramble');
    await dmApp.spellRows.assertRow('goblin', 'Slots', ['Bramble']);
    await dmApp.spellRows.assertDetails('goblin', 'Bramble', 'No level');
  });

  it('filters the SRD spell list by the search term', async () => {
    const dmApp = await goblin();
    const dialog = await dmApp.spellRows.searchSrdSpell('goblin', 'At will', 'Acid');
    await dmApp.spellRows.assertSrdSpell(dialog, 'Acid Arrow');
    await dmApp.spellRows.assertSrdSpell(dialog, 'Acid Splash');
    await dmApp.spellRows.assertSrdSpell(dialog, 'Aid', false);
  });

  it('offers no SRD spells when they could not be fetched, and adds the name as typed', async () => {
    msw.use(
      http.get(
        'https://www.dnd5eapi.co/api/2024/spells',
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const dmApp = await goblin();
    const dialog = await dmApp.spellRows.searchSrdSpell('goblin', 'At will', 'Acid Arrow');
    await dmApp.spellRows.assertSrdSpell(dialog, 'Acid Arrow', false);
    await dmApp.user.click(getAdd(dialog));
    await dmApp.spellRows.assertRow('goblin', 'At will', ['Acid Arrow']);
  });
});

describe('Changing and removing spells', () => {
  it("changes a Limited Use's limit and count", async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Limited', 'Blink', { uses: 1 });
    await dmApp.spellRows.changeSpell('goblin', 'Blink', { limit: 'Per rest', uses: 3 });
    await dmApp.spellRows.assertPips('goblin', 'Blink use', 3, 0);
    await dmApp.spellRows.assertDetails('goblin', 'Blink', '3/rest');
  });

  it('sets a level on a slot spell that had none', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Bramble');
    await dmApp.spellRows.changeSpell('goblin', 'Bramble', { level: '2nd' });
    await dmApp.spellRows.assertPips('goblin', '2nd-level slot', 1, 0);
  });

  it('removes a spell, and Undo puts it back', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Limited', 'Shadow Lash', { uses: 1 });
    await dmApp.spellRows.removeSpell('goblin', 'Shadow Lash');
    await dmApp.spellRows.assertNoSpells('goblin');
    await dmApp.spellRows.assertUndoLine('goblin', 'Removed Shadow Lash');
    await dmApp.spellRows.undo('goblin');
    await dmApp.spellRows.assertRow('goblin', 'Limited', ['Shadow Lash']);
  });
});

describe('The Spells & Abilities dialog', () => {
  it('opens from the toolbar of a card with no rows, which has no add buttons', async () => {
    const dmApp = await goblin();
    const card = await dmApp.spellRows.findCard('goblin');
    expect(queryByRole(card, 'button', { name: /^Add another kind|^Add to / })).toBeNull();
    const dialog = await dmApp.spellRows.openSpells('goblin');
    const tabs = getAllByRole(dialog, 'tab').map((tab) => tab.textContent);
    expect(tabs).toEqual(['Legendary', 'Resistance', 'Leveled', 'Slots', 'Limited', 'At will']);
  });

  it('opens on the first row the Creature has', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Mage');
    dmApp.spellRows.assertTab(await dmApp.spellRows.openSpells('Mage'), 'Limited');
  });

  it('stays open after Add, cleared, with focus in the name and what was added', async () => {
    const dmApp = await goblin();
    const dialog = await dmApp.spellRows.typeSpell('goblin', 'At will', 'Light');
    await dmApp.user.click(getByRole(dialog, 'button', { name: 'Add' }));
    await dmApp.spellRows.assertRow('goblin', 'At will', ['Light']);
    expect(await dmApp.spellRows.findDialog('goblin')).toBe(dialog);
    expect(getByRole(dialog, 'combobox', { name: 'Spell' })).toHaveValue('');
    dmApp.spellRows.assertFocused('Spell');
    expect(dialog).toHaveTextContent('Added Light');
  });

  it('adds with Enter from the name, staying open', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.openAdd('goblin', 'At will');
    getByRole(await dmApp.spellRows.findDialog('goblin'), 'combobox', { name: 'Spell' }).focus();
    await dmApp.user.keyboard('Light{Enter}');
    await dmApp.spellRows.assertRow('goblin', 'At will', ['Light']);
    dmApp.spellRows.assertFocused('Spell');
  });

  it('files a Cantrip added on Leveled under At will', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Prestidigitation', { level: 'Cantrip' });
    await dmApp.spellRows.assertRow('goblin', 'At will', ['Prestidigitation']);
  });

  it('closes with its X, giving focus back to the toolbar button', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.openSpells('goblin');
    await dmApp.spellRows.closeDialog('goblin');
    expect(dmApp.spellRows.queryDialog('goblin')).toBeNull();
    dmApp.spellRows.assertFocused('Spells & Abilities');
  });

  it('closes with Escape', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.openSpells('goblin');
    await dmApp.user.keyboard('{Escape}');
    expect(dmApp.spellRows.queryDialog('goblin')).toBeNull();
  });

  it('shows an ⓘ once the name matches the SRD, opening its text over the dialog', async () => {
    const dmApp = await goblin();
    const dialog = await dmApp.spellRows.openAdd('goblin', 'Leveled');
    await dmApp.user.type(getByRole(dialog, 'combobox', { name: 'Spell' }), 'Firebal');
    expect(queryByRole(dialog, 'button', { name: /details$/ })).toBeNull();
    await dmApp.user.type(getByRole(dialog, 'combobox', { name: 'Spell' }), 'l');
    await dmApp.user.click(await findByRole(dialog, 'button', { name: 'Fireball details' }));
    const details = await screen.findByRole('dialog', { name: 'Fireball' });
    expect(await dmApp.spellRows.findSrdText(details)).toHaveTextContent('Evocation');
    await dmApp.user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Fireball' })).toBeNull();
    expect(dmApp.spellRows.queryDialog('goblin')).not.toBeNull();
  });

  it('says Custom Description (Optional)', async () => {
    const dmApp = await goblin();
    const dialog = await dmApp.spellRows.openAdd('goblin', 'Limited');
    expect(
      getByRole(dialog, 'textbox', { name: 'Custom Description (Optional)' }),
    ).toBeInTheDocument();
  });
});

describe("The dialog's lists", () => {
  it('lists nothing when the tab has nothing', async () => {
    const dmApp = await goblin();
    const dialog = await dmApp.spellRows.openAdd('goblin', 'At will');
    expect(queryByRole(dialog, 'button', { name: /^Spells \(/ })).toBeNull();
  });

  it('starts closed with a count, and stays open through adds and removes', async () => {
    const dmApp = await goblin();
    const dialog = await dmApp.spellRows.typeSpell('goblin', 'At will', 'Light');
    await dmApp.user.click(getByRole(dialog, 'button', { name: 'Add' }));
    const toggle = getByRole(dialog, 'button', { name: 'Spells (1)' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(queryByRole(dialog, 'list')).toBeNull();
    await dmApp.user.click(toggle);
    await dmApp.user.type(getByRole(dialog, 'combobox', { name: 'Spell' }), 'Mage Hand{Enter}');
    await dmApp.spellRows.assertList(dialog, ['Light', 'Mage Hand']);
    await dmApp.spellRows.removeFromList(dialog, 'Light');
    expect(getByRole(dialog, 'button', { name: 'Spells (1)' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await dmApp.spellRows.closeDialog('goblin');
    const again = await dmApp.spellRows.openAdd('goblin', 'At will');
    expect(getByRole(again, 'button', { name: 'Spells (1)' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('lists Leveled spells with their levels, by level, those with none last', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Bramble');
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Fireball', { srd: true });
    await dmApp.spellRows.addSpell('goblin', 'Leveled', 'Bless', { level: '1st' });
    const dialog = await dmApp.spellRows.openAdd('goblin', 'Leveled');
    await dmApp.spellRows.assertList(dialog, ['Bless · 1st', 'Fireball · 3rd', 'Bramble']);
  });

  it('lists each Limited spell with its limit, a line each where they share uses', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addSrdCreature('Mage');
    const dialog = await dmApp.spellRows.openAdd('Mage', 'Limited');
    expect(getByRole(dialog, 'button', { name: 'Spells & Abilities (3)' })).toBeVisible();
    await dmApp.spellRows.assertList(dialog, [
      'Fireball · 2/day',
      'Counterspell · 3/day',
      'Shield · 3/day',
    ]);
    await dmApp.spellRows.removeFromList(dialog, 'Counterspell');
    await dmApp.spellRows.assertList(dialog, ['Fireball · 2/day', 'Shield · 3/day']);
    await dmApp.spellRows.assertPips('Mage', 'Shield use', 3, 0);
  });

  it('removes from the list with Undo on the card line, and none of its own', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'At will', 'Light');
    const dialog = await dmApp.spellRows.openAdd('goblin', 'At will');
    await dmApp.spellRows.removeFromList(dialog, 'Light');
    expect(queryByRole(dialog, 'button', { name: /^Undo/ })).toBeNull();
    await dmApp.spellRows.assertUndoLine('goblin', 'Removed Light');
    await dmApp.spellRows.undo('goblin');
    await dmApp.spellRows.assertRow('goblin', 'At will', ['Light']);
  });

  it('lists and removes Legendary Actions', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addLegendaryAction('goblin', 'Tail Swipe');
    const dialog = await dmApp.spellRows.openAdd('goblin', 'Legendary');
    expect(getByRole(dialog, 'button', { name: 'Legendary Actions (1)' })).toBeVisible();
    await dmApp.spellRows.assertList(dialog, ['Tail Swipe']);
    await dmApp.spellRows.removeFromList(dialog, 'Tail Swipe');
    expect(queryByRole(dialog, 'button', { name: /^Legendary Actions/ })).toBeNull();
    const card = await dmApp.spellRows.findCard('goblin');
    expect(queryByRole(card, 'group', { name: 'Legendary' })).toBeNull();
  });
});

describe('Spell rows from the keyboard', () => {
  it('closes a pop-up with Escape, giving focus back to its button', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Limited', 'Blink', { uses: 1 });
    await dmApp.spellRows.pressButton('goblin', 'Blink details');
    await dmApp.user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Blink' })).toBeNull();
    dmApp.spellRows.assertFocused('Blink details');
  });

  it('gives focus to Undo after a removal', async () => {
    const dmApp = await goblin();
    await dmApp.spellRows.addSpell('goblin', 'Limited', 'Blink', { uses: 1 });
    await dmApp.spellRows.removeSpell('goblin', 'Blink');
    dmApp.spellRows.assertFocused('Undo');
  });
});

async function findOption(dialog: HTMLElement, text: string) {
  const results = await findByRole(dialog, 'listbox', { name: /search results$/ });
  return findByText(results, text);
}

const getAdd = (dialog: HTMLElement) => getByRole(dialog, 'button', { name: 'Add' });
