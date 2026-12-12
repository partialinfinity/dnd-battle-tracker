import type { UserEvent } from '@testing-library/user-event';
import { screen, getByRole, getByLabelText, fireEvent } from '@testing-library/react';

export default class RulesSearchBar {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  // Ctrl+Shift+F (Cmd on a Mac); is-hotkey matches on keyCode.
  toggleByHotkey() {
    fireEvent.keyDown(window, { key: 'F', keyCode: 70, which: 70, ctrlKey: true, shiftKey: true });
  }

  async enterText(text: string) {
    const searchBar = await screen.findByRole('search');
    const input = getByLabelText(searchBar, 'Search rules using D&D Beyond');
    return this.user.type(input, text);
  }

  async assertSearch(text: string) {
    const searchBar = await screen.findByRole('search');
    const link = getByRole(searchBar, 'link');
    return expect(link).toHaveAttribute('href', `https://www.dndbeyond.com/search?q=${text}`);
  }

  async assertOpen() {
    const searchBar = await screen.findByRole('search');
    return expect(searchBar).toBeVisible();
  }

  async assertClosed() {
    const searchBar = await screen.queryByRole('search');
    return expect(searchBar).toBeNull();
  }
}
