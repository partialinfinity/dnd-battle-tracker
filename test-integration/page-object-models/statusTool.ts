import type { UserEvent } from '@testing-library/user-event';
import { screen, findByRole } from '@testing-library/react';

export default class StatusTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  findToolbar(name: string) {
    return screen.findByRole('toolbar', { name: `${name} toolbar` });
  }

  async assertPressed(name: string) {
    const toolbar = await this.findToolbar(name);
    const statusTool = await findByRole(toolbar, 'button', { name: 'Stabilize' });
    expect(statusTool).toBeVisible();
    expect(statusTool).toHaveAttribute('aria-pressed', 'true');
  }

  async assertNotPressed(name: string) {
    const toolbar = await this.findToolbar(name);
    const statusTool = await findByRole(toolbar, 'button', { name: 'Kill' });
    expect(statusTool).toBeVisible();
    expect(statusTool).toHaveAttribute('aria-pressed', 'false');
  }
}
