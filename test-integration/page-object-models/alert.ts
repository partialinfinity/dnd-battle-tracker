import type { UserEvent } from '@testing-library/user-event';
import { getByRole, screen } from '@testing-library/react';

export default class Alert {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async clickYes() {
    const dialog = await screen.findByRole('alertdialog');
    const yes = getByRole(dialog, 'button', { name: 'Yes' });
    return this.user.click(yes);
  }

  async clickNo() {
    const dialog = await screen.findByRole('alertdialog');
    const no = getByRole(dialog, 'button', { name: 'No' });
    return this.user.click(no);
  }

  async close() {
    await screen.findByRole('alertdialog');
    return this.user.keyboard('{Escape}');
  }

  async assertMessage(message: string) {
    const dialog = await screen.findByRole('alertdialog');
    return expect(dialog).toHaveTextContent(message);
  }

  async assertNotVisible() {
    const dialog = screen.queryByRole('alertdialog');
    return expect(dialog).toBeNull();
  }
}
