import type { UserEvent } from '@testing-library/user-event';
import { screen, getByRole, queryByRole } from '@testing-library/react';

export default class BattleToolbar {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async startBattle() {
    const battleToolbar = await screen.findByRole('banner');
    // "Start battle", or "Start (2 missing)" while any initiative is missing.
    const startBattleButton = getByRole(battleToolbar, 'button', { name: /^Start/ });
    return this.user.click(startBattleButton);
  }

  async assertStartMissing(missing: number) {
    const battleToolbar = await screen.findByRole('banner');
    const name = missing > 0 ? `Start (${missing} missing)` : 'Start battle';
    expect(getByRole(battleToolbar, 'button', { name })).toBeVisible();
  }

  async assertStartFocused() {
    const battleToolbar = await screen.findByRole('banner');
    expect(getByRole(battleToolbar, 'button', { name: /^Start/ })).toHaveFocus();
  }

  async nextTurn() {
    const battleToolbar = await screen.findByRole('banner');
    const nextTurnButton = getByRole(battleToolbar, 'button', { name: 'Next turn' });
    return this.user.click(nextTurnButton);
  }

  async advanceTurns(turns: number) {
    const advances = Array.from({ length: turns }, () => this.nextTurn());
    return Promise.all(advances);
  }

  async previousTurn() {
    const battleToolbar = await screen.findByRole('banner');
    return this.user.click(getByRole(battleToolbar, 'button', { name: 'Previous turn' }));
  }

  async assertPreviousTurnDisabled(disabled = true) {
    const battleToolbar = await screen.findByRole('banner');
    const previous = getByRole(battleToolbar, 'button', { name: 'Previous turn' });
    expect(previous).toHaveAttribute('aria-disabled', String(disabled));
  }

  /** The purple note under Next turn naming who can take a Legendary Action; none for []. */
  async assertCanAct(names: string[]) {
    const note = screen.queryByText(/^Can act:/);
    if (names.length === 0) expect(note).toBeNull();
    else expect(note).toHaveTextContent(`Can act: ${names.join(', ')}`);
  }

  async assertRound(round: number) {
    const battleToolbar = await screen.findByRole('banner');
    expect(getByRole(battleToolbar, 'region', { name: 'round' })).toHaveTextContent(
      `Round:${round}`,
    );
  }
  async assertTimeElapsed(time: string) {
    const battleToolbar = await screen.findByRole('banner');
    const timeElapsed = getByRole(battleToolbar, 'region', { name: 'time elapsed' });
    return expect(timeElapsed).toHaveTextContent(`Time Elapsed:${time}`);
  }

  async assertStats() {
    const battleToolbar = await screen.findByRole('banner');
    const turn = queryByRole(battleToolbar, 'region', { name: 'turn' });
    expect(turn).toBeVisible();
    const creatures = queryByRole(battleToolbar, 'region', { name: 'creatures' });
    expect(creatures).toBeVisible();
    const round = queryByRole(battleToolbar, 'region', { name: 'round' });
    expect(round).toBeVisible();
    const timeElapsed = queryByRole(battleToolbar, 'region', { name: 'time elapsed' });
    return expect(timeElapsed).toBeVisible();
  }

  async assertStartBattleDisabled() {
    const battleToolbar = await screen.findByRole('banner');
    const startBattleButton = getByRole(battleToolbar, 'button', { name: 'Start battle' });
    return expect(startBattleButton).toHaveAttribute('aria-disabled', 'true');
  }
}
