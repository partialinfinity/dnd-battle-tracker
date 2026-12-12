import type { UserEvent } from '@testing-library/user-event';
import { screen, findByText, findByRole } from '@testing-library/react';

export default class HpTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async damageCreature(name: string, damage: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const damageHealTool = await findByText(toolMenu, 'Damage/Heal');
    await this.user.type(damageHealTool, damage);
    const damageButton = await findByRole(toolMenu, 'button', { name: 'Damage' });
    return this.user.click(damageButton);
  }

  async healCreature(name: string, hp: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const damageHealTool = await findByText(toolMenu, 'Damage/Heal');
    await this.user.type(damageHealTool, hp);
    const healButton = await findByRole(toolMenu, 'button', { name: 'Heal' });
    return this.user.click(healButton);
  }

  async setCreatureMaxHp(name: string, hp: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const maxHpTool = await findByText(toolMenu, 'Max HP');
    await this.user.type(maxHpTool, hp);
    const submitButton = await findByRole(toolMenu, 'button', { name: 'Add/Edit Max HP' });
    return this.user.click(submitButton);
  }

  async setCreatureTempHp(name: string, hp: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tempHpTool = await findByText(toolMenu, 'Temp HP');
    await this.user.type(tempHpTool, hp);
    const submitButton = await findByRole(toolMenu, 'button', { name: 'Add/Edit Temp HP' });
    return this.user.click(submitButton);
  }

  async assertDamageDisabled(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const damageButton = await findByRole(toolMenu, 'button', { name: 'Damage' });
    expect(damageButton).toHaveAttribute('aria-disabled', 'true');
  }

  async assertHealDisabled(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const healButton = await findByRole(toolMenu, 'button', { name: 'Heal' });
    expect(healButton).toHaveAttribute('aria-disabled', 'true');
  }

  async assertTempHpDisabled(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;
    const tempHpButton = await findByRole(toolMenu, 'button', { name: 'Add/Edit Temp HP' });
    expect(tempHpButton).toHaveAttribute('aria-disabled', 'true');
  }
}
