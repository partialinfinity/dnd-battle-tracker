import type { UserEvent } from '@testing-library/user-event';
import {
  screen,
  findByRole,
  findAllByRole,
  findByText,
  queryByRole,
  getByText,
  queryByText,
} from '@testing-library/react';

export default class SpellcastingTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async openTotalSpellSlots(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tab', { name: 'Total slots' });
    return this.user.click(tab);
  }

  async openUsedSpellSlots(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tab', { name: 'Used slots' });
    return this.user.click(tab);
  }

  async openUsedSpells(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tab', { name: 'Used spells' });
    return this.user.click(tab);
  }

  async openTotalSpells(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tab', { name: 'Total spells' });
    return this.user.click(tab);
  }

  async setUsedSpellSlotValue(name: string, level: string, value: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return this.user.type(spellSlot, value);
  }

  async setTotalSpellSlotValue(name: string, level: string, value: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return this.user.type(spellSlot, value);
  }

  async addUsedSpell(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const spellTool = await findByRole(tab, 'combobox', { name: `Add spells for ${name}` });
    await this.user.type(spellTool, spell);
    const add = await findByRole(spellTool.parentElement!, 'button', { name: 'Add spell' });
    return this.user.click(add);
  }

  async addUsedSpellByKeyboard(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const spellTool = await findByRole(tab, 'combobox', { name: `Add spells for ${name}` });
    await this.user.type(spellTool, spell);
    const add = await findByRole(spellTool.parentElement!, 'button', { name: 'Add spell' });
    return this.user.type(add, '{enter}');
  }

  async searchUsedSrdSpell(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const spellTool = await findByRole(tab, 'combobox', { name: `Add spells for ${name}` });
    return this.user.type(spellTool, spell);
  }

  async addUsedSrdSpell(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const spellTool = await findByRole(tab, 'combobox', { name: `Add spells for ${name}` });
    await this.user.type(spellTool, spell);

    const spells = queryByRole(tab, 'listbox', { name: 'Spell search results' }) as HTMLElement;
    const spellResult = await findByText(spells, spell);
    await this.user.click(spellResult);

    const add = await findByRole(spellTool.parentElement!, 'button', { name: 'Add spell' });
    return this.user.click(add);
  }

  async addTotalSpell(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tabpanel', { name: 'Total spells' });
    const spellTool = await findByRole(tab, 'combobox', { name: `Add spells for ${name}` });
    await this.user.type(spellTool, spell);
    const add = await findByRole(spellTool.parentElement!, 'button', { name: 'Add spell' });
    return this.user.click(add);
  }

  async setTotalSpellValue(name: string, spell: string, value: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total spells' });
    const totalSpell = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return this.user.type(totalSpell, value);
  }

  async setUsedSpellValue(name: string, spell: string, value: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const usedSpell = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return this.user.type(usedSpell, value);
  }

  async assertUsedSpellSlotValue(name: string, level: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return expect(spellSlot).toHaveValue(value);
  }

  async assertUsedSpellSlotDisabled(name: string, level: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return expect(spellSlot).toHaveAttribute('aria-disabled', 'true');
  }

  async assertUsedSpellSlotMin(name: string, level: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return expect(spellSlot).toHaveAttribute('min', value);
  }

  async assertUsedSpellSlotMax(name: string, level: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return expect(spellSlot).toHaveAttribute('max', value);
  }

  async assertTotalSpellSlotValue(name: string, level: string, value: string | number | null) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return expect(spellSlot).toHaveValue(value);
  }

  async assertTotalSpellSlotMin(name: string, level: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return expect(spellSlot).toHaveAttribute('min', value);
  }

  async assertTotalSpellSlotMax(name: string, level: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total slots' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: `${level} Level` });
    return expect(spellSlot).toHaveAttribute('max', value);
  }

  async assertUsedSpellsEmpty(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const spells = queryByRole(tabPanel, 'list', { name: 'Spells' });
    return expect(spells).toBeNull();
  }

  async assertTotalSpellsEmpty(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total spells' });
    const spells = queryByRole(tabPanel, 'list', { name: 'Spells' });
    return expect(spells).toBeNull();
  }

  async assertUsedSpellsContains(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const spells = await findByRole(tabPanel, 'list', { name: 'Spells' });
    const usedSpell = getByText(spells, spell);
    return expect(usedSpell).toBeVisible();
  }

  async assertTotalSpellsContains(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total spells' });
    const spells = await findByRole(tabPanel, 'list', { name: 'Spells' });
    const usedSpell = getByText(spells, spell);
    return expect(usedSpell).toBeVisible();
  }

  async assertUsedSpellValue(name: string, spell: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const usedSpell = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return expect(usedSpell).toHaveValue(value);
  }

  async assertUsedSpellMin(name: string, spell: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const usedSpell = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return expect(usedSpell).toHaveAttribute('min', value);
  }

  async assertUsedSpellMax(name: string, spell: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const totalSpell = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return expect(totalSpell).toHaveAttribute('max', value);
  }

  async assertTotalSpellValue(name: string, spell: string, value: string | number | null) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total spells' });
    const totalSpell = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return expect(totalSpell).toHaveValue(value);
  }

  async assertTotalSpells(name: string, number: number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total spells' });
    const spells = await findAllByRole(tabPanel, 'listitem');
    return expect(spells).toHaveLength(number);
  }

  async assertTotalSpellMin(name: string, spell: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total spells' });
    const totalSpell = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return expect(totalSpell).toHaveAttribute('min', value);
  }

  async assertTotalSpellMax(name: string, spell: string, value: string | number) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Total spells' });
    const totalSpell = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return expect(totalSpell).toHaveAttribute('max', value);
  }

  async assertUsedSpellDisabled(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tabPanel = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });
    const spellSlot = await findByRole(tabPanel, 'spinbutton', { name: spell });
    return expect(spellSlot).toHaveAttribute('aria-disabled', 'true');
  }

  async assertUsedSrdSpell(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });

    const spells = queryByRole(tab, 'listbox', { name: 'Spell search results' }) as HTMLElement;
    const spellResult = await findByText(spells, spell);
    return expect(spellResult).toBeVisible();
  }

  async assertNotUsedSrdSpell(name: string, spell: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });

    const spells = queryByRole(tab, 'listbox', { name: 'Spell search results' }) as HTMLElement;
    const spellResult = queryByText(spells, spell);
    return expect(spellResult).toBeNull();
  }

  async assertNoUsedSrdSpells(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tab = await findByRole(toolMenu, 'tabpanel', { name: 'Used spells' });

    const spells = queryByRole(tab, 'listbox', { name: 'Spell search results' });
    return expect(spells).toBeNull();
  }
}
