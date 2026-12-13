import type { UserEvent } from '@testing-library/user-event';
import { screen, findByRole } from '@testing-library/react';

export default class SelectTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  findToolbar(name: string) {
    return screen.findByRole('toolbar', { name: `${name} toolbar` });
  }

  async assertPressed(name: string) {
    const toolbar = await this.findToolbar(name);
    const selectTool = await findByRole(toolbar, 'checkbox', { name: 'Select' });
    expect(selectTool).toBeVisible();
    expect(selectTool).toBeChecked();
  }

  async assertNotPressed(name: string) {
    const toolbar = await this.findToolbar(name);
    const selectTool = await findByRole(toolbar, 'checkbox', { name: 'Select' });
    expect(selectTool).toBeVisible();
    expect(selectTool).not.toBeChecked();
  }
}
