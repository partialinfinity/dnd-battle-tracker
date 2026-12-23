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

  /** The Alias under the name, as the Dungeon Master sees it; null for none. */
  async assertAlias(name: string, alias: string | null) {
    const creature = await screen.findByRole('region', { name });
    const shown = queryAllByText(
      creature,
      (_, element) =>
        element?.tagName === 'P' && !!element.textContent?.startsWith('Alias, what Players see: '),
    ).map((element) => element.textContent);
    expect(shown).toEqual(alias === null ? [] : [`Alias, what Players see: ${alias}`]);
  }

  /** Whether the card is spaced as the list's first, with no gap above it. */
  async assertSpacedAsFirst(name: string, first: boolean) {
    const creature = await screen.findByRole('region', { name });
    expect(creature.classList.contains('creature-wrapper__first')).toBe(first);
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
