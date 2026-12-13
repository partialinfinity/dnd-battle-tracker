import type { UserEvent } from '@testing-library/user-event';
import { screen, findByText, findByRole } from '@testing-library/react';
import { editChip, findChip } from './acTool';

/** The Init chip on a Creature card, and the tie breaker in its More menu. */
export default class InitiativeTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  setCreatureInitiative(
    name: string,
    initiative: string,
    commit: 'Enter' | 'blur' | 'Escape' = 'Enter',
  ) {
    return editChip(this.user, name, 'Init', initiative, commit);
  }

  async setTieBreaker(name: string, tieBreaker: string) {
    const toolbar = await screen.findByRole('toolbar', { name: `${name} toolbar` });
    const more = await findByRole(toolbar, 'button', { name: 'More' });
    if (more.getAttribute('aria-expanded') !== 'true') await this.user.click(more);
    const toolMenu = await screen.findByRole('menu', { name: `${name} tool menu` });
    const tieBreakerTool = await findByText(toolMenu, 'Tie Breaker');
    await this.user.type(tieBreakerTool, tieBreaker);
    const submitButton = await findByRole(toolMenu, 'button', { name: 'Add Tie Breaker' });
    return this.user.click(submitButton);
  }

  findChip(name: string) {
    return findChip(name, 'Init');
  }

  async assertInitiative(name: string, initiative: string | number) {
    const chip = await findChip(name, 'Init');
    expect(chip).toHaveAccessibleName(`Init ${initiative}`);
  }

  /** The Active Creature's Init chip is shown but blocked. */
  async assertDisabled(name: string) {
    const chip = await findChip(name, 'Init');
    expect(chip).toHaveAttribute('aria-disabled', 'true');
  }
}
