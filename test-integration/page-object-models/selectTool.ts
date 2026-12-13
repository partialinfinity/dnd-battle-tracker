import type { UserEvent } from '@testing-library/user-event';
import { screen } from '@testing-library/react';

/** The select checkbox in a Creature card's header. */
export default class SelectTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  findCheckbox(name: string) {
    return screen.findByRole('checkbox', { name: `Select ${name}` });
  }

  async assertPressed(name: string) {
    const checkbox = await this.findCheckbox(name);
    expect(checkbox).toBeVisible();
    expect(checkbox).toBeChecked();
  }

  async assertNotPressed(name: string) {
    const checkbox = await this.findCheckbox(name);
    expect(checkbox).toBeVisible();
    expect(checkbox).not.toBeChecked();
  }
}
