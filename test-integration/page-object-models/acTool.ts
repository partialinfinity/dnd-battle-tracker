import type { UserEvent } from '@testing-library/user-event';
import { screen, findByText, findByRole } from '@testing-library/react';

export default class AcTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async setCreatureAc(name: string, ac: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const acTool = await findByText(toolMenu, 'Armor Class');
    await this.user.type(acTool, ac);
    const acButton = await findByRole(toolMenu, 'button', { name: 'Add/Edit AC' });
    return this.user.click(acButton);
  }
}
