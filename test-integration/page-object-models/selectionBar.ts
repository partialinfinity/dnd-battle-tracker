import type { UserEvent } from '@testing-library/user-event';
import { screen, getByRole, queryByRole, within } from '@testing-library/react';

/** The bar under the battle toolbar while anything is selected. */
export default class SelectionBar {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  find() {
    return screen.findByRole('toolbar', { name: 'Selected Creatures' });
  }

  async button(name: string | RegExp) {
    return getByRole(await this.find(), 'button', { name });
  }

  async damage(amount: string) {
    const field = getByRole(await this.find(), 'textbox', {
      name: 'Damage or heal selected Creatures: amount or dice',
    });
    await this.user.clear(field);
    await this.user.type(field, amount);
    return this.user.click(await this.button('Damage selected Creatures'));
  }

  async heal(amount: string) {
    const field = getByRole(await this.find(), 'textbox', {
      name: 'Damage or heal selected Creatures: amount or dice',
    });
    await this.user.clear(field);
    await this.user.type(field, amount);
    return this.user.keyboard('{Shift>}{Enter}{/Shift}');
  }

  async toggleCondition(condition: string) {
    const conditions = await this.button('Conditions');
    if (conditions.getAttribute('aria-expanded') !== 'true') await this.user.click(conditions);
    const group = screen.getByRole('group', { name: 'Conditions on the selection' });
    return this.user.click(getByRole(group, 'checkbox', { name: condition }));
  }

  async press(name: string | RegExp) {
    return this.user.click(await this.button(name));
  }

  async remove() {
    await this.press(/^Remove/);
    return this.user.click(await screen.findByRole('button', { name: 'Yes' }));
  }

  unselectAll() {
    return this.press('Unselect all');
  }

  async assertCount(count: number) {
    expect(await this.find()).toHaveTextContent(`${count} selected`);
  }

  assertClosed() {
    expect(screen.queryByRole('toolbar', { name: 'Selected Creatures' })).toBeNull();
  }

  async assertButton(name: string | RegExp) {
    expect(await this.button(name)).toBeVisible();
  }

  async assertNoButton(name: string | RegExp) {
    expect(queryByRole(await this.find(), 'button', { name })).toBeNull();
  }

  async assertCondition(condition: string, checked: 'true' | 'false' | 'mixed') {
    const conditions = await this.button('Conditions');
    if (conditions.getAttribute('aria-expanded') !== 'true') await this.user.click(conditions);
    const group = screen.getByRole('group', { name: 'Conditions on the selection' });
    expect(within(group).getByRole('checkbox', { name: condition })).toHaveAttribute(
      'aria-checked',
      checked,
    );
  }

  async assertStatus(message: string) {
    const bar = await this.find();
    await expect.poll(() => getByRole(bar, 'status').textContent).toBe(message);
  }
}
