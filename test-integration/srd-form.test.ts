import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import msw from './mocks/server';
import DmApp from './page-object-models/dmApp';

const API = 'https://www.dnd5eapi.co/api/2024';
const failure = () => new HttpResponse(null, { status: 500 });

/** Gives responses time to arrive, and React time to show them. */
const settle = () => act(() => delay(20));

/** Holds a monster's response back until the returned function is called. */
function holdBack(monster: string) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  msw.use(
    http.get(`${API}/monsters/${monster}`, async () => {
      await released;
      return HttpResponse.json({ index: monster, name: 'Goblin', hit_points: 7, dexterity: 14 });
    }),
  );
  return async () => {
    release();
    await settle();
  };
}

const status = () =>
  screen.getAllByRole('status').find((element) => element.closest('.create-creature-form--srd'))!;
const nameField = () => screen.getByRole('combobox', { name: /Name \(required\)/ });
const addButton = () => screen.getByRole('button', { name: 'Add creature' });

describe("while a monster's stats load", () => {
  it('says so and holds Add', async () => {
    const release = holdBack('goblin');
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.selectSrdCreature('Goblin');

    expect(status()).toHaveTextContent("Loading Goblin's stats…");
    expect(addButton()).toBeDisabled();
    await userEvent.type(nameField(), '{Enter}');
    dmApp.createCreatureForm.assertCreaturesEmpty();
    expect(nameField()).toHaveValue('Goblin');

    await release();
    expect(status()).toHaveTextContent("Using Goblin's SRD stats.");
    expect(addButton()).toBeEnabled();
    await dmApp.createCreatureForm.assertHp('7');
  });

  it('drops them once a different name is typed', async () => {
    const release = holdBack('goblin');
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.selectSrdCreature('Goblin');

    await userEvent.clear(nameField());
    await userEvent.type(nameField(), 'Aragorn');
    await release();

    expect(nameField()).toHaveValue('Aragorn');
    await dmApp.createCreatureForm.assertHp('');
    expect(status()).toBeEmptyDOMElement();
    expect(addButton()).toBeEnabled();
  });

  it('keeps what was typed in the meantime', async () => {
    const release = holdBack('goblin');
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.selectSrdCreature('Goblin');

    const armorClass = screen.getByRole('spinbutton', {
      name: 'create creature form. AC (optional)',
    });
    await userEvent.type(armorClass, '18');
    await release();

    expect(armorClass).toHaveDisplayValue('18');
    await dmApp.createCreatureForm.assertHp('7');
  });
});

describe('an attached monster', () => {
  it('keeps its stats when renamed', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.selectSrdCreature('Goblin');

    await userEvent.type(nameField(), ' Boss');

    await dmApp.createCreatureForm.assertHp('7');
    expect(status()).toHaveTextContent("Using Goblin's SRD stats.");
  });

  it('loses its stats when they are removed, keeping what was typed', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.selectSrdCreature('Goblin');
    const armorClass = screen.getByRole('spinbutton', {
      name: 'create creature form. AC (optional)',
    });
    await userEvent.clear(armorClass);
    await userEvent.type(armorClass, '18');

    await userEvent.click(screen.getByRole('button', { name: 'Remove stats' }));

    expect(nameField()).toHaveValue('Goblin');
    await dmApp.createCreatureForm.assertHp('');
    await dmApp.createCreatureForm.assertInitiative('');
    expect(armorClass).toHaveDisplayValue('18');
    expect(status()).toBeEmptyDOMElement();
  });

  it('loses its stats when the name is cleared', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.selectSrdCreature('Goblin');

    await userEvent.clear(nameField());

    await dmApp.createCreatureForm.assertHp('');
    await dmApp.createCreatureForm.assertInitiative('');
    expect(screen.queryByRole('button', { name: 'Remove stats' })).toBeNull();
  });
});

describe('when the SRD is unavailable', () => {
  it("says a picked monster's stats must be typed", async () => {
    msw.use(http.get(`${API}/monsters/goblin`, failure));
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.selectSrdCreature('Goblin');

    await waitFor(() =>
      expect(status()).toHaveTextContent("SRD unavailable: enter Goblin's stats yourself."),
    );
    expect(addButton()).toBeEnabled();
  });

  it('loads the monsters at the next search', async () => {
    msw.use(http.get(`${API}/monsters`, failure, { once: true }));
    const dmApp = new DmApp();
    await settle();

    await dmApp.createCreatureForm.typeName('goblin');

    await dmApp.createCreatureForm.assertCreatureExists('Goblin');
  });

  it('loads the spells at the next search', async () => {
    let requests = 0;
    msw.use(
      http.get(`${API}/spells`, () => {
        requests += 1;
        return requests < 3 ? failure() : undefined;
      }),
    );
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await settle();

    const dialog = await dmApp.spellRows.searchSrdSpell('goblin', 'At will', 'Acid');

    await dmApp.spellRows.assertSrdSpell(dialog, 'Acid Arrow');
  });
});
