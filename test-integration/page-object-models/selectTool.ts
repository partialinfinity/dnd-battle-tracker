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
    const selectTool = await findByRole(toolbar, 'button', { name: 'Unselect' });
    expect(selectTool).toBeVisible();
    expect(selectTool).toHaveAttribute('aria-pressed', 'true');
  }

  async assertNotPressed(name: string) {
    const toolbar = await this.findToolbar(name);
    const selectTool = await findByRole(toolbar, 'button', { name: 'Select' });
    expect(selectTool).toBeVisible();
    expect(selectTool).toHaveAttribute('aria-pressed', 'false');
  }
}
