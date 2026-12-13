import type { UserEvent } from '@testing-library/user-event';
import {
  screen,
  findByRole,
  findByText,
  getByRole,
  queryByRole,
  queryByText,
  getAllByRole,
} from '@testing-library/react';

/**
 * Spellcasting: the menu's steppers (slots per level, uses per day) and the
 * pips on the card that use and restore them.
 */
export default class SpellcastingTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  /** The Spellcasting menu, opened again if a tap on the card closed it. */
  async findMenu(name: string) {
    const menu = screen.queryByRole('menu', { name: `${name} tool menu` });
    if (menu) return menu;
    const toolbar = await screen.findByRole('toolbar', { name: `${name} toolbar` });
    await this.user.click(getByRole(toolbar, 'button', { name: 'Spellcasting' }));
    return screen.findByRole('menu', { name: `${name} tool menu` });
  }

  async findStepper(name: string, label: string) {
    return findByRole(await this.findMenu(name), 'group', { name: label });
  }

  async step(name: string, label: string, direction: 'More' | 'Fewer', times = 1) {
    const stepper = await this.findStepper(name, label);
    const button = getByRole(stepper, 'button', { name: `${direction} ${label}` });
    for (let i = 0; i < times; i += 1) await this.user.click(button);
  }

  /** Sets a level's slots, like setSlots('Mage', '1st', 2). */
  setSlots(name: string, level: string, slots: number) {
    return this.step(name, `${level}-level slots`, 'More', slots);
  }

  setSpellUses(name: string, spell: string, uses: number) {
    return this.step(name, `${spell} uses per day`, 'More', uses);
  }

  async findSpellInput(name: string) {
    return findByRole(await this.findMenu(name), 'combobox', { name: `Add spells for ${name}` });
  }

  async addSpell(name: string, spell: string) {
    const input = await this.findSpellInput(name);
    await this.user.type(input, spell);
    const add = await findByRole(input.parentElement!, 'button', { name: 'Add spell' });
    return this.user.click(add);
  }

  async searchSrdSpell(name: string, spell: string) {
    return this.user.type(await this.findSpellInput(name), spell);
  }

  async addSrdSpell(name: string, spell: string) {
    const input = await this.findSpellInput(name);
    await this.user.type(input, spell);
    const menu = await this.findMenu(name);
    const results = await findByRole(menu, 'listbox', { name: 'Spell search results' });
    await this.user.click(await findByText(results, spell));
    const add = await findByRole(input.parentElement!, 'button', { name: 'Add spell' });
    return this.user.click(add);
  }

  /** Taps a pip on the card, by its name ("1st-level slot 1 of 4, available"). */
  async tapPip(name: string, pip: string) {
    const pips = await screen.findByRole('list', { name: `${name} spellcasting` });
    return this.user.click(getByRole(pips, 'button', { name: pip }));
  }

  async assertSlots(name: string, level: string, slots: number) {
    const stepper = await this.findStepper(name, `${level}-level slots`);
    expect(getByRole(stepper, 'status')).toHaveTextContent(String(slots));
  }

  async assertSpellUses(name: string, spell: string, uses: number) {
    const stepper = await this.findStepper(name, `${spell} uses per day`);
    expect(getByRole(stepper, 'status')).toHaveTextContent(String(uses));
  }

  /** At its most, More is disabled; at none, Fewer is. */
  async assertStepperBounds(name: string, label: string, { fewer, more }: Record<string, boolean>) {
    const stepper = await this.findStepper(name, label);
    const button = (direction: string) =>
      getByRole(stepper, 'button', { name: `${direction} ${label}` });
    if (fewer) expect(button('Fewer')).toBeEnabled();
    else expect(button('Fewer')).toBeDisabled();
    if (more) expect(button('More')).toBeEnabled();
    else expect(button('More')).toBeDisabled();
  }

  async assertSpells(name: string, spells: string[]) {
    const menu = await this.findMenu(name);
    const steppers = getAllByRole(menu, 'group').filter((group) =>
      group.getAttribute('aria-label')?.endsWith(' uses per day'),
    );
    expect(steppers.map((group) => group.getAttribute('aria-label'))).toEqual(
      spells.map((spell) => `${spell} uses per day`),
    );
  }

  /** How many of a group's pips are available and spent, like ('1st-level slot', 3, 1). */
  async assertPips(name: string, what: string, available: number, spent: number) {
    const pips = await screen.findByRole('list', { name: `${name} spellcasting` });
    const total = available + spent;
    const names = getAllByRole(pips, 'button')
      .map((pip) => pip.getAttribute('aria-label') as string)
      .filter((pip) => pip.startsWith(`${what} `) && pip.includes(` of ${total}, `));
    expect(names.filter((pip) => pip.endsWith('available'))).toHaveLength(available);
    expect(names.filter((pip) => pip.endsWith('spent'))).toHaveLength(spent);
  }

  assertNoPips(name: string) {
    expect(screen.queryByRole('list', { name: `${name} spellcasting` })).toBeNull();
  }

  async assertSrdSpell(name: string, spell: string) {
    const menu = await this.findMenu(name);
    const results = await findByRole(menu, 'listbox', { name: 'Spell search results' });
    expect(await findByText(results, spell)).toBeVisible();
  }

  async assertNotSrdSpell(name: string, spell: string) {
    const menu = await this.findMenu(name);
    const results = queryByRole(menu, 'listbox', { name: 'Spell search results' });
    expect(results && queryByText(results, spell)).toBeFalsy();
  }

  async assertNoSrdSpells(name: string) {
    const menu = await this.findMenu(name);
    expect(queryByRole(menu, 'listbox', { name: 'Spell search results' })).toBeNull();
  }
}
