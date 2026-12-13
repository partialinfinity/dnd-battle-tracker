import type { UserEvent } from '@testing-library/user-event';
import { screen, findByText, findByRole } from '@testing-library/react';

/** The HP field on the creature toolbar, and the HP menu behind its ▾. */
export default class HpTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async findToolbar(name: string) {
    return screen.findByRole('toolbar', { name: `${name} toolbar` });
  }

  async findField(name: string) {
    const toolbar = await this.findToolbar(name);
    return findByRole(toolbar, 'textbox', { name: `Damage or heal ${name}: amount or dice` });
  }

  async enterAmount(name: string, amount: string) {
    const field = await this.findField(name);
    await this.user.clear(field);
    return this.user.type(field, amount);
  }

  /** Types the amount and presses − (Damage). */
  async damageCreature(name: string, damage: string) {
    await this.enterAmount(name, damage);
    const toolbar = await this.findToolbar(name);
    return this.user.click(await findByRole(toolbar, 'button', { name: `Damage ${name}` }));
  }

  /** Types the amount and presses + (Heal). */
  async healCreature(name: string, hp: string) {
    await this.enterAmount(name, hp);
    const toolbar = await this.findToolbar(name);
    return this.user.click(await findByRole(toolbar, 'button', { name: `Heal ${name}` }));
  }

  /** Types the amount and presses Enter, or Shift+Enter to heal. */
  async enterByKeyboard(name: string, amount: string, heal = false) {
    await this.enterAmount(name, amount);
    return this.user.keyboard(heal ? '{Shift>}{Enter}{/Shift}' : '{Enter}');
  }

  async openMenu(name: string) {
    const toolbar = await this.findToolbar(name);
    const menuButton = await findByRole(toolbar, 'button', { name: 'Hit point options' });
    if (menuButton.getAttribute('aria-expanded') !== 'true') await this.user.click(menuButton);
    return screen.findByRole('menu', { name: `${name} tool menu` });
  }

  async setCreatureMaxHp(name: string, hp: string) {
    const toolMenu = await this.openMenu(name);
    const maxHpTool = await findByText(toolMenu, 'Max HP');
    await this.user.type(maxHpTool, hp);
    const submitButton = await findByRole(toolMenu, 'button', { name: 'Add/Edit Max HP' });
    return this.user.click(submitButton);
  }

  async setCreatureTempHp(name: string, hp: string) {
    const toolMenu = await this.openMenu(name);
    const tempHpTool = await findByText(toolMenu, 'Temp HP');
    await this.user.type(tempHpTool, hp);
    const submitButton = await findByRole(toolMenu, 'button', { name: 'Add/Edit Temp HP' });
    return this.user.click(submitButton);
  }

  /** The HP bar on the Creature's card, by its accessible name. */
  async assertHitPoints(name: string, label: string) {
    const card = await screen.findByRole('region', {
      name: new RegExp(`^(active creature )?${name}( expanded)?$`),
    });
    expect(await findByRole(card, 'img', { name: label })).toBeVisible();
  }

  async assertStatus(name: string, message: string) {
    const toolbar = await this.findToolbar(name);
    const status = await findByRole(toolbar, 'status');
    await expect.poll(() => status.textContent).toBe(message);
  }

  async assertTempHpDisabled(name: string) {
    const toolMenu = await this.openMenu(name);
    const tempHpButton = await findByRole(toolMenu, 'button', { name: 'Add/Edit Temp HP' });
    expect(tempHpButton).toHaveAttribute('aria-disabled', 'true');
  }
}
