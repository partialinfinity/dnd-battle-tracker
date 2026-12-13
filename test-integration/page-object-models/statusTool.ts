import type { UserEvent } from '@testing-library/user-event';
import { screen, findByRole } from '@testing-library/react';

/** Down and Stabilize, in the HP menu. */
export default class StatusTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async findStatusButton(name: string, action: 'Down' | 'Stabilize') {
    const toolMenu = await screen.findByRole('menu', { name: `${name} tool menu` });
    return findByRole(toolMenu, 'button', { name: action });
  }

  /** Down was pressed: the button now offers Stabilize, pressed. */
  async assertPressed(name: string) {
    const button = await this.findStatusButton(name, 'Stabilize');
    expect(button).toHaveAttribute('aria-pressed', 'true');
  }

  async assertNotPressed(name: string) {
    const button = await this.findStatusButton(name, 'Down');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  }
}
