import type { UserEvent } from '@testing-library/user-event';
import { screen, findByText, fireEvent, waitFor, getAllByRole } from '@testing-library/react';

function findSrdSearch() {
  return screen.findByRole('combobox', { name: 'create creature form. Name (required)' });
}

export default class CreateCreatureForm {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  findHpField() {
    return screen.findByRole('combobox', { name: 'create creature form. Hit points (optional)' });
  }

  async submitCreature() {
    const add = await screen.findByRole('button', { name: 'Add creature' });
    return this.user.click(add);
  }

  async submitName() {
    const nameField = await screen.findByRole('combobox', {
      name: 'create creature form. Name (required)',
    });
    return this.user.type(nameField, '{enter}');
  }

  async submitInitiative() {
    const initiativeField = await screen.findByRole('textbox', {
      name: 'create creature form. Initiative (optional)',
    });
    return this.user.type(initiativeField, '{enter}');
  }

  async submitHp() {
    const hpField = await this.findHpField();
    return this.user.type(hpField, '{enter}');
  }

  async submitAc() {
    const acField = await screen.findByRole('spinbutton', {
      name: 'create creature form. AC (optional)',
    });
    return this.user.type(acField, '{enter}');
  }

  async submitQuantity() {
    const quantityField = await screen.findByRole('textbox', {
      name: 'create creature form. Quantity (required)',
    });
    return this.user.type(quantityField, '{enter}');
  }

  async enterCreatureName(name: string) {
    const nameField = await screen.findByText('Creature Name');
    return this.user.type(nameField, name);
  }

  async enterInitiative(initiative: string) {
    const initiativeField = await screen.findByRole('textbox', {
      name: 'create creature form. Initiative (optional)',
    });
    return this.user.type(initiativeField, initiative);
  }

  async clearInitiative() {
    const initiativeField = await screen.findByRole('textbox', {
      name: 'create creature form. Initiative (optional)',
    });
    return this.user.clear(initiativeField);
  }

  async enterHp(hp: string) {
    const hpField = await this.findHpField();
    return this.user.type(hpField, hp);
  }

  async enterAc(ac: string) {
    const acField = await screen.findByRole('spinbutton', {
      name: 'create creature form. AC (optional)',
    });
    return this.user.type(acField, ac);
  }

  async enterAlias(alias: string) {
    const aliasField = await screen.findByRole('textbox', {
      name: 'create creature form. Alias (optional), what Players see, numbered with Qty',
    });
    return this.user.type(aliasField, alias);
  }

  async enterQuantity(quantity: string) {
    const quantityField = await screen.findByText('Quantity');
    await this.user.type(quantityField, '{backspace}');
    await this.user.type(quantityField, '{delete}');
    await this.user.type(quantityField, quantity);
  }

  async navigateToCreatureByKeyboard(nameText: string) {
    const srdSearch = await findSrdSearch();
    const creatures = screen.queryByRole('listbox', {
      name: 'Creature search results',
    }) as HTMLElement;
    const creatureNodes = creatures.childNodes;
    const creatureIndex = Array.from(creatureNodes).findIndex(
      (node) => node.textContent === nameText,
    );
    const navigationSteps = Array.from({ length: creatureIndex + 1 });
    const promises = navigationSteps.map(
      () =>
        new Promise((resolve) => {
          const keyDown = fireEvent.keyDown(srdSearch, { key: 'arrowdown', keyCode: 40 });
          resolve(keyDown);
        }),
    );
    return Promise.all(promises);
  }

  async selectSrdCreature(name: string) {
    await this.enterCreatureName(name);
    const creatures = screen.queryByRole('listbox', {
      name: 'Creature search results',
    }) as HTMLElement;
    const creature = await findByText(creatures, name);
    return this.user.click(creature);
  }

  async selectHpRoll() {
    const hpDropdown = await this.findHpField();
    await this.user.click(hpDropdown);
    const hpOptions = screen.queryByRole('listbox', { name: 'Creature HP options' }) as HTMLElement;
    const hpRoll = getAllByRole(hpOptions, 'option')[1];
    return this.user.click(hpRoll);
  }

  async selectHpAverage() {
    const hpDropdown = await this.findHpField();
    await this.user.click(hpDropdown);
    const hpOptions = screen.queryByRole('listbox', { name: 'Creature HP options' }) as HTMLElement;
    const hpRoll = getAllByRole(hpOptions, 'option')[0];
    return this.user.click(hpRoll);
  }

  async selectHpRollByKeyboard() {
    const hpDropdown = await this.findHpField();
    await this.user.type(hpDropdown, '{AltLeft>}{ArrowDown}{/AltLeft}');
    fireEvent.keyDown(hpDropdown, { key: 'arrowdown', keyCode: 40 });
    fireEvent.keyDown(hpDropdown, { key: 'arrowdown', keyCode: 40 });
    return fireEvent.keyDown(hpDropdown, { key: 'enter', keyCode: 13 });
  }

  async openHpOptions() {
    const hpOptions = screen.queryByRole('listbox', { name: 'Creature HP options' });
    if (hpOptions) return Promise.resolve();
    const hpDropdown = await this.findHpField();
    return this.user.click(hpDropdown);
  }

  async addSrdCreature(name: string) {
    await this.enterCreatureName(name);
    const creatures = screen.queryByRole('listbox', {
      name: 'Creature search results',
    }) as HTMLElement;
    const creature = await findByText(creatures, name);
    await this.user.click(creature);
    return this.submitCreature();
  }

  async selectSrdCreatureByKeyboard(name: string) {
    await this.enterCreatureName(name);
    await this.navigateToCreatureByKeyboard(name);
    const srdSearch = await findSrdSearch();
    return fireEvent.keyDown(srdSearch, { key: 'enter', keyCode: 13 });
  }

  // Roll each is a switch: per creature turns it on, as group turns it off.
  async setRollEach(name: string, on: boolean) {
    const rollEachSwitch = await screen.findByRole('switch', { name });
    if ((rollEachSwitch.getAttribute('aria-checked') === 'true') !== on) {
      await this.user.click(rollEachSwitch);
    }
  }

  async setRollInitiativePerCreature() {
    return this.setRollEach('Roll initiative for each', true);
  }

  async setRollHpPerCreature() {
    return this.setRollEach('Roll HP for each', true);
  }

  async setRollInitiativeAsGroup() {
    return this.setRollEach('Roll initiative for each', false);
  }

  async setRollHpAsGroup() {
    return this.setRollEach('Roll HP for each', false);
  }

  async addCreature(
    name: string,
    initiative?: string | null,
    hp?: string | null,
    quantity?: string | null,
    rollEachInitiative?: boolean | null,
    rollEachHp?: boolean | null,
    ac?: string | null,
  ) {
    await this.enterCreatureName(name);

    if (initiative) {
      const initiativeField = await screen.findByText('Initiative (optional)');
      await this.user.type(initiativeField, initiative);
    }

    if (hp) {
      const hpField = await screen.findByText('HP (optional)');
      await this.user.type(hpField, hp);
    }

    if (ac) {
      const acField = await screen.findByText('AC (optional)');
      await this.user.type(acField, ac);
    }

    if (quantity) {
      await this.enterQuantity(quantity);
    }

    if (rollEachInitiative) {
      await this.setRollInitiativePerCreature();
    }

    if (rollEachHp) {
      await this.setRollHpPerCreature();
    }

    return this.submitCreature();
  }

  async typeName(name: string) {
    const srdSearch = await findSrdSearch();
    return this.user.type(srdSearch, name);
  }

  async navigateCreaturesUp() {
    const srdSearch = await findSrdSearch();
    fireEvent.keyDown(srdSearch, { key: 'arrowup', keyCode: 38 });
  }

  async navigateCreaturesDown() {
    const srdSearch = await findSrdSearch();
    fireEvent.keyDown(srdSearch, { key: 'arrowdown', keyCode: 40 });
  }

  async openCreatures() {
    const names = screen.queryByRole('listbox', { name: 'Creature search results' });
    if (names) return Promise.resolve();
    const srdSearch = await findSrdSearch();
    return this.user.click(srdSearch);
  }

  async closeCreatures() {
    const names = screen.queryByRole('listbox', { name: 'Creature search results' });
    if (names) {
      const srdSearch = await findSrdSearch();
      return this.user.click(srdSearch);
    }
    return Promise.resolve();
  }

  async closeCreaturesByKeyboard() {
    const names = screen.queryByRole('listbox', { name: 'Creature search results' });
    if (names) {
      const srdSearch = await findSrdSearch();
      return fireEvent.keyDown(srdSearch, { key: 'esc', keyCode: 27 });
    }
    return Promise.resolve();
  }

  async assertSrdSearchClosed() {
    const srdSearch = await findSrdSearch();
    return expect(srdSearch).toHaveAttribute('aria-expanded', 'false');
  }

  async assertSrdSearchOpen() {
    const srdSearch = await findSrdSearch();
    return expect(srdSearch).toHaveAttribute('aria-expanded', 'true');
  }

  assertCreaturesEmpty() {
    const names = screen.queryByRole('listbox', { name: 'Creature search results' });
    expect(names).toBe(null);
  }

  assertHpOptionsEmpty() {
    const names = screen.queryByRole('listbox', { name: 'Creature HP options' });
    expect(names).toBe(null);
  }

  async assertHpOptionExists(hp: string | number) {
    const hpOptions = screen.queryByRole('listbox', { name: 'Creature HP options' }) as HTMLElement;
    const option = await findByText(hpOptions, hp);
    return expect(option).toBeVisible();
  }

  assertHpOptionsLength(length: number) {
    const hpOptions = screen.queryByRole('listbox', { name: 'Creature HP options' }) as HTMLElement;
    expect(hpOptions.childElementCount).toBe(length);
  }

  async assertCreatureSelected(nameText: string) {
    const names = screen.queryByRole('listbox', { name: 'Creature search results' }) as HTMLElement;
    const name = await findByText(names, nameText);
    return expect(name).toHaveAttribute('aria-selected', 'true');
  }

  async assertCreatureNotSelected(nameText: string) {
    const names = screen.queryByRole('listbox', { name: 'Creature search results' }) as HTMLElement;
    const name = await findByText(names, nameText);
    return expect(name).toHaveAttribute('aria-selected', 'false');
  }

  async assertCreatureExists(nameText: string) {
    const names = screen.queryByRole('listbox', { name: 'Creature search results' }) as HTMLElement;
    const name = await findByText(names, nameText);
    return expect(name).toBeVisible();
  }

  assertCreaturesLength(length: number) {
    const names = screen.queryByRole('listbox', { name: 'Creature search results' }) as HTMLElement;
    expect(names.childElementCount).toBe(length);
  }

  async assertName(name: string) {
    const srdSearch = await findSrdSearch();
    await waitFor(() => expect(srdSearch).toHaveDisplayValue(name));
  }

  async assertHp(hp: string | number) {
    const hpField = await this.findHpField();
    await waitFor(() => expect(hpField).toHaveDisplayValue(String(hp)));
  }

  async assertInitiative(initiative: string | number) {
    const initiativeField = await screen.findByLabelText('Initiative (optional)');
    await waitFor(() => expect(initiativeField).toHaveDisplayValue(String(initiative)));
  }

  async assertAc(ac: string | number) {
    const acField = await screen.findByLabelText('AC (optional)');
    await waitFor(() => expect(acField).toHaveDisplayValue(String(ac)));
  }

  async assertInvalid() {
    const hpField = await this.findHpField();
    const form = hpField.closest('form')!;
    expect(form.checkValidity()).toBe(false);
  }

  async assertValid() {
    const hpField = await this.findHpField();
    const form = hpField.closest('form')!;
    expect(form.checkValidity()).toBe(true);
  }
}
