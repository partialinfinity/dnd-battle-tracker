import type { UserEvent } from '@testing-library/user-event';
import { screen, getByRole } from '@testing-library/react';

export default class Navigation {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async navigateTo(view: string) {
    const nav = await screen.findByRole('navigation');
    const navButton = getByRole(nav, 'button', { name: view });
    return this.user.click(navButton);
  }
}
