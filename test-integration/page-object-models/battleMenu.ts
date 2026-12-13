import type { UserEvent } from '@testing-library/user-event';
import { screen, findByRole, findAllByRole, fireEvent, queryByRole } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// The theme choices are radio items: System theme, Light theme, Dark theme.
const roleOf = (name: string | RegExp) =>
  typeof name === 'string' && name.endsWith(' theme') ? 'menuitemradio' : 'menuitem';

export default class BattleMenu {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async toggle() {
    const button = await screen.findByRole('button', { name: 'Battle Menu' });
    return this.user.click(button);
  }

  async closeByKeyboard() {
    const button = await screen.findByRole('button', { name: 'Battle Menu' });
    return fireEvent.keyDown(button, { key: 'esc', keyCode: 27 });
  }

  async navigate(steps: number, forward: boolean = true) {
    const button = await screen.findByRole('button', { name: 'Battle Menu' });
    const navigationSteps = Array.from({ length: steps });
    const key = forward ? 'ArrowDown' : 'ArrowUp';
    const keyCode = forward ? 40 : 38;
    const promises = navigationSteps.map(
      () =>
        new Promise((resolve) => {
          const keyDown = fireEvent.keyDown(button, { key, code: key, keyCode });
          resolve(keyDown);
        }),
    );
    return Promise.all(promises);
  }

  async navigateHome() {
    const button = await screen.findByRole('button', { name: 'Battle Menu' });
    return fireEvent.keyDown(button, { key: 'home', code: 'home', keyCode: '36' });
  }

  async navigateEnd() {
    const button = await screen.findByRole('button', { name: 'Battle Menu' });
    return fireEvent.keyDown(button, { key: 'end', code: 'end', keyCode: '35' });
  }

  async selectMenuItem(name: string) {
    const menu = await screen.findByRole('menu', { name: 'Battle Menu' });
    const item = await findByRole(menu, roleOf(name), { name });
    return this.user.click(item);
  }

  async selectMenuItemByKeyboard(name: string) {
    const menu = await screen.findByRole('menu', { name: 'Battle Menu' });
    const item = await findByRole(menu, roleOf(name), { name });
    return fireEvent.keyDown(item, { key: 'Enter', code: 'Enter', keyCode: 13 });
  }

  async loadBattle() {
    const file = new File(['hello'], 'battle.json', { type: 'application/json' });
    const input = screen.getByTestId('load-battle');
    return userEvent.upload(input, file);
  }

  async assertClosed() {
    const button = await screen.findByRole('button', { name: 'Battle Menu' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    const menu = screen.queryByRole('menu', { name: 'Battle Menu' });
    return expect(menu).toBeNull();
  }

  async assertOpen() {
    const button = await screen.findByRole('button', { name: 'Battle Menu' });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.queryByRole('menu', { name: 'Battle Menu' });
    return expect(menu).toBeVisible();
  }

  async assertMenuItem(name: string) {
    const menu = await screen.findByRole('menu', { name: 'Battle Menu' });
    const item = await findByRole(menu, roleOf(name), { name });
    return expect(item).toBeVisible();
  }

  async assertMenuItemNotVisible(name: string | RegExp) {
    const menu = await screen.findByRole('menu', { name: 'Battle Menu' });
    const item = queryByRole(menu, roleOf(name), { name });
    return expect(item).toBeNull();
  }

  async assertThemeChecked(name: string) {
    const menu = await screen.findByRole('menu', { name: 'Battle Menu' });
    const choices = await findAllByRole(menu, 'menuitemradio');
    const checked = choices.filter((choice) => choice.getAttribute('aria-checked') === 'true');
    expect(checked.map((choice) => choice.textContent)).toEqual([name]);
  }

  async assertMenuItemsLength(length: number) {
    const menu = await screen.findByRole('menu', { name: 'Battle Menu' });
    const items = await findAllByRole(menu, 'menuitem');
    return expect(items).toHaveLength(length);
  }

  async assertMenuItemFocused(name: string) {
    const menu = await screen.findByRole('menu', { name: 'Battle Menu' });
    const item = await findByRole(menu, roleOf(name), { name });
    return expect(item).toHaveFocus();
  }

  async assertButtonFocused() {
    const button = await screen.findByRole('button', { name: 'Battle Menu' });
    return expect(button).toHaveFocus();
  }
}
