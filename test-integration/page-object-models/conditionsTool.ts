import type { UserEvent } from '@testing-library/user-event';
import { screen, queryByRole, fireEvent } from '@testing-library/react';

export default class ConditionsTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async selectCondition(name: string, condition: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const conditionOption = queryByRole(toolMenu, 'checkbox', { name: condition }) as HTMLElement;
    return this.user.click(conditionOption);
  }

  async selectConditionUsingKeyboard(name: string, condition: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const conditionOption = queryByRole(toolMenu, 'checkbox', { name: condition }) as HTMLElement;
    return fireEvent.keyDown(conditionOption, { code: 'Space' });
  }

  async assertConditionAvailable(name: string, condition: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const conditionOption = queryByRole(toolMenu, 'checkbox', { name: condition });
    expect(conditionOption).toBeVisible();
  }

  async assertConditionInactive(name: string, condition: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const conditionOption = queryByRole(toolMenu, 'checkbox', { name: condition });
    expect(conditionOption).toHaveAttribute('aria-checked', 'false');
  }

  async assertConditionActive(name: string, condition: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const conditionOption = queryByRole(toolMenu, 'checkbox', { name: condition });
    expect(conditionOption).toHaveAttribute('aria-checked', 'true');
  }
}
