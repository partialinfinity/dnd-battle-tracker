import type { UserEvent } from '@testing-library/user-event';
import { screen, findByRole, getAllByText, queryAllByText } from '@testing-library/react';

export default class Creature {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async expand(name: string) {
    const creature = await screen.findByRole('region', { name });
    const button = await findByRole(creature, 'button', { name: `expand ${name}` });
    return this.user.click(button);
  }

  async select(name: string) {
    const creature = await screen.findByRole('checkbox', { name });
    return this.user.click(creature);
  }

  async assertExpandedTextVisible(name: string, text: string) {
    const creature = await screen.findByRole('region', { name: `${name} expanded` });
    const screenText = getAllByText(creature, (_, element) => element?.textContent === text);
    expect(screenText.length).toBeGreaterThan(0);
  }

  // The card's own text: its toolbar has labels (Spellcasting) of its own.
  async assertExpandedTextNotVisible(name: string, text: string) {
    const creature = await screen.findByRole('region', { name: `${name} expanded` });
    const onCard = queryAllByText(creature, text).filter(
      (element) => !element.closest('.creature-toolbar-wrapper'),
    );
    expect(onCard).toEqual([]);
  }

  async assertFocused(name: string) {
    const creature = await screen.findByRole('region', { name });
    const button = await findByRole(creature, 'button', { name: `expand ${name}` });
    expect(button).toHaveFocus();
  }

  async assertUnselectedFocused(name: string) {
    const creature = await screen.findByRole('checkbox', { name });
    expect(creature).toHaveFocus();
  }
}
