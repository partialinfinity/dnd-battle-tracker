import type { UserEvent } from '@testing-library/user-event';
import { screen, findByText, findByRole } from '@testing-library/react';

export default class InitiativeTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async setCreatureInitiative(name: string, initiative: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const initiativeTool = await findByText(toolMenu, 'Initiative');
    await this.user.type(initiativeTool, initiative);
    const submitButton = await findByRole(toolMenu, 'button', { name: 'Add Initiative' });
    return this.user.click(submitButton);
  }

  async setTieBreaker(name: string, tieBreaker: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tieBreakerTool = await findByText(toolMenu, 'Tie Breaker');
    await this.user.type(tieBreakerTool, tieBreaker);
    const submitButton = await findByRole(toolMenu, 'button', { name: 'Add Tie Breaker' });
    return this.user.click(submitButton);
  }

  async assertDisabled(name: string) {
    const toolbar = await screen.findByRole('toolbar', { name: `${name} toolbar` });
    const toolbarButton = await findByRole(toolbar, 'button', { name: 'Initiative' });
    expect(toolbarButton).toHaveAttribute('aria-disabled', 'true');
  }
}
