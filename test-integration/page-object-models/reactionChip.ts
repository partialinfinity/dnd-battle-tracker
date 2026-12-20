import type { UserEvent } from '@testing-library/user-event';
import { findByRole, queryByRole, screen } from '@testing-library/react';

/** A Creature's Reaction chip, in its card header beside AC and Init (#223). */
export default class ReactionChip {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async findCard(name: string) {
    return screen.findByRole('region', {
      name: new RegExp(`^(active creature )?${name}( expanded)?$`),
    });
  }

  async findChip(name: string) {
    return findByRole(await this.findCard(name), 'button', {
      name: new RegExp(
        `^${name}: (Reaction available|Reaction used|Reaction: can't react \\(.+\\))$`,
      ),
    });
  }

  async tap(name: string) {
    await this.user.click(await this.findChip(name));
  }

  async assertAvailable(name: string) {
    expect(await this.findChip(name)).toHaveAccessibleName(`${name}: Reaction available`);
  }

  async assertUsed(name: string) {
    expect(await this.findChip(name)).toHaveAccessibleName(`${name}: Reaction used`);
  }

  /** Can't react: why on hover, and not clickable. */
  async assertCantReact(name: string, why: string) {
    const chip = await this.findChip(name);
    expect(chip).toHaveAccessibleName(`${name}: Reaction: can't react (${why})`);
    expect(chip).toHaveAttribute('title', `Reaction: can't react (${why})`);
    expect(chip).toHaveAttribute('aria-disabled', 'true');
  }

  async assertNoChip(name: string) {
    const card = await this.findCard(name);
    expect(queryByRole(card, 'button', { name: /Reaction|Can't react/ })).toBeNull();
  }
}
