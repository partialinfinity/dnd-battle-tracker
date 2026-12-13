import type { UserEvent } from '@testing-library/user-event';
import { screen, findByRole } from '@testing-library/react';

export default class MenuTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  /** The More menu holds these buttons, in order. */
  async assertMoreItems(name: string, items: string[]) {
    const toolMenu = await screen.findByRole('menu', { name: `${name} tool menu` });
    const buttons = Array.from(toolMenu.querySelectorAll('button')).map(
      (button) => button.getAttribute('aria-label') ?? button.getAttribute('title'),
    );
    expect(buttons).toEqual(items);
  }

  async findAliasField(name: string) {
    const toolMenu = await screen.findByRole('menu', { name: `${name} tool menu` });
    return findByRole(toolMenu, 'textbox', { name: `Alias for ${name}, what Players see` });
  }

  /** Types an Alias in place of the one there and sets it with Enter. */
  async setAlias(name: string, alias: string) {
    const field = await this.findAliasField(name);
    await this.user.clear(field);
    await this.user.type(field, `${alias}{Enter}`);
  }

  async clearAlias(name: string) {
    const toolMenu = await screen.findByRole('menu', { name: `${name} tool menu` });
    return this.user.click(await findByRole(toolMenu, 'button', { name: 'Clear alias' }));
  }

  async assertAliasField(name: string, alias: string) {
    expect(await this.findAliasField(name)).toHaveValue(alias);
  }

  async lockCreature(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const lockTool = await findByRole(toolMenu, 'button', { name: `Lock ${name}` });
    return this.user.click(lockTool);
  }

  async unlockCreature(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const lockTool = await findByRole(toolMenu, 'button', { name: `Unlock ${name}` });
    return this.user.click(lockTool);
  }

  async shareCreature(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', { name: `${name} hidden from Players` });
    return this.user.click(shareTool);
  }

  async unshareCreature(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', { name: `${name} shown to Players` });
    return this.user.click(shareTool);
  }

  async shareHP(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', {
      name: `${name} HP hidden from Players`,
    });
    return this.user.click(shareTool);
  }

  async unshareHP(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', { name: `${name} HP shown to Players` });
    return this.user.click(shareTool);
  }

  async removeCreature(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const removeTool = await findByRole(toolMenu, 'button', { name: `remove ${name}` });
    return this.user.click(removeTool);
  }

  // The stat-block link, or the D&D Beyond search, is on the card's header.
  async assertCreatureStatBlockLink(name: string) {
    const link = screen.getByRole('link', { name: `${name} stat block` });
    expect(link).toBeVisible();
    const expectedHref = `https://www.dndbeyond.com/monsters/${name.toLowerCase()}`;
    return expect(link).toHaveAttribute('href', expectedHref);
  }

  async assertCreatureSearchLink(name: string) {
    const link = screen.getByRole('link', { name: `Search ${name} on D&D Beyond` });
    expect(link).toBeVisible();
    const expectedHref = `https://www.dndbeyond.com/monsters?filter-search=${name}&sort=cr`;
    return expect(link).toHaveAttribute('href', expectedHref);
  }

  async assertNoCreatureSearchLink(name: string) {
    const link = screen.queryByRole('link', { name: `Search ${name} on D&D Beyond` });
    expect(link).toBeNull();
  }

  async assertNoCreatureStatBlockLink(name: string) {
    const link = screen.queryByRole('link', { name: `${name} stat block` });
    expect(link).toBeNull();
  }

  async assertCreatureUnlocked(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const lockTool = await findByRole(toolMenu, 'button', { name: `Lock ${name}` });
    expect(lockTool).toBeVisible();
    expect(lockTool).toHaveAttribute('aria-pressed', 'false');
  }

  async assertCreatureLocked(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const lockTool = await findByRole(toolMenu, 'button', { name: `Unlock ${name}` });
    expect(lockTool).toBeVisible();
    expect(lockTool).toHaveAttribute('aria-pressed', 'true');
  }

  async assertCreatureNotShared(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', { name: `${name} hidden from Players` });
    expect(shareTool).toBeVisible();
    expect(shareTool).toHaveAttribute('aria-pressed', 'false');
  }

  async assertCreatureShared(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', { name: `${name} shown to Players` });
    expect(shareTool).toBeVisible();
    expect(shareTool).toHaveAttribute('aria-pressed', 'true');
  }

  async assertHPNotShared(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', {
      name: `${name} HP hidden from Players`,
    });
    expect(shareTool).toBeVisible();
    expect(shareTool).toHaveAttribute('aria-pressed', 'false');
  }

  async assertHPShared(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', { name: `${name} HP shown to Players` });
    expect(shareTool).toBeVisible();
    expect(shareTool).toHaveAttribute('aria-pressed', 'true');
  }

  async assertCreatureShareDisabled(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', { name: `${name} shown to Players` });
    expect(shareTool).toHaveAttribute('aria-disabled', 'true');
  }

  async assertCreatureShareEnabled(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const shareTool = await findByRole(toolMenu, 'button', { name: `${name} hidden from Players` });
    expect(shareTool).toHaveAttribute('aria-disabled', 'false');
  }

  async assertRemoveCreatureDisabled(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const removeTool = await findByRole(toolMenu, 'button', { name: `remove ${name}` });
    expect(removeTool).toHaveAttribute('aria-disabled', 'true');
  }

  async assertRemoveCreatureFocused(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` }) as HTMLElement;

    const removeTool = await findByRole(toolMenu, 'button', { name: `remove ${name}` });
    expect(removeTool).toHaveFocus();
  }
}
