 
import {
  screen,
  getByRole,
} from '@testing-library/react';

export default class Navigation {
  constructor(user) {
    this.user = user;
  }

  async navigateTo(view) {
    const nav = await screen.findByRole('navigation');
    const navButton = getByRole(nav, 'button', { name: view });
    return this.user.click(navButton);
  }
}
