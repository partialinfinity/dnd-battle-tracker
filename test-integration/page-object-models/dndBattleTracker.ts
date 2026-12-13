import type { UserEvent } from '@testing-library/user-event';
import {
  render,
  screen,
  getAllByText,
  getByRole,
  getAllByRole,
  findByRole,
  findAllByRole,
  queryAllByRole,
  queryByRole,
  waitFor,
  type RenderResult,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RulesSearchBar from './rulesSearchBar';
import BattleMenu from './battleMenu';
import Creature from './creature';
import type { ReactElement } from 'react';

export default class DndBattleTracker {
  screen: RenderResult;
  creature: Creature;
  battleMenu: BattleMenu;
  rulesSearchBar: RulesSearchBar;
  user: UserEvent;
  constructor(component: ReactElement) {
    this.user = userEvent.setup();
    this.rulesSearchBar = new RulesSearchBar(this.user);
    this.battleMenu = new BattleMenu(this.user);
    this.creature = new Creature(this.user);
    this.screen = render(component);
  }

  close() {
    this.screen.unmount();
  }

  static async assertCreatureList(expectedCreatureNames: string[]) {
    const main = await screen.findByRole('main');
    const creatures = await findAllByRole(main, 'region');
    // The card's own heading: a confirmation dialog inside it has one too.
    const creatureNames = creatures.map(
      (creature) => getAllByRole(creature, 'heading')[0].textContent,
    );
    return expect(creatureNames).toEqual(expectedCreatureNames);
  }

  async assertUnselectedCreatureList(expectedCreatureNames: string[]) {
    const main = await screen.findByRole('main');
    const checkboxes = await findAllByRole(main, 'checkbox');
    // Unselected creatures are checkboxes holding the creature's name; the Select tool is not.
    const creatures = checkboxes.filter((checkbox) => queryByRole(checkbox, 'heading'));
    // The card's own heading: a confirmation dialog inside it has one too.
    const creatureNames = creatures.map(
      (creature) => getAllByRole(creature, 'heading')[0].textContent,
    );
    return expect(creatureNames).toEqual(expectedCreatureNames);
  }

  async assertCreatureListEmpty() {
    const main = await screen.findByRole('main');
    const creatures = await queryAllByRole(main, 'region');
    return expect(creatures).toHaveLength(0);
  }

  async assertCreatureListLength(length: number) {
    const main = await screen.findByRole('main');
    const creatures = await queryAllByRole(main, 'region');
    return expect(creatures).toHaveLength(length);
  }

  static async assertCreatureVisible(
    name: string,
    hp?: string | number | null,
    ac?: string | number | null,
    note?: string | null,
  ) {
    const creature = await screen.findByRole('region', { name });

    if (hp) {
      // The HP bar: "10 of 10 hit points", or a Player's "Hit points: Injured".
      const hpBar = getByRole(creature, 'img', {
        name: (accessibleName) =>
          accessibleName.startsWith(`${hp} of `) || accessibleName === `Hit points: ${hp}`,
      });
      expect(hpBar).toBeVisible();
    }

    if (ac) {
      const acChip = getByRole(creature, 'button', { name: `AC ${ac}` });
      expect(acChip).toBeVisible();
    }

    if (note) {
      // A condition shows as a chip, and in the list of an expanded card.
      const noteValues = getAllByText(creature, note);
      expect(noteValues[0]).toBeVisible();
    }

    return expect(creature).toBeVisible();
  }

  static async assertError(message: string) {
    const errorBar = await screen.findByRole('alert');
    return expect(errorBar).toHaveTextContent(message);
  }

  assertNoErrors() {
    const errorBar = screen.queryByRole('alert');
    return expect(errorBar).toBeNull();
  }

  static async assertCurrentTurn(enabled: boolean, name: string) {
    const banner = await screen.findByRole('banner');
    const currentTurnButton = await findByRole(banner, 'button', { name });
    expect(currentTurnButton).toBeVisible();
    expect(currentTurnButton).toHaveTextContent(name);
    if (enabled) {
      return expect(currentTurnButton).toHaveAttribute('aria-disabled', 'false');
    }
    return expect(currentTurnButton).toHaveAttribute('aria-disabled', 'true');
  }

  async assertCreatureActive(name: string) {
    const creature = await screen.findByRole('region', { name: `active creature ${name}` });
    const button = await findByRole(creature, 'button', { name: `expand ${name}` });
    expect(button).toHaveFocus();
    // Its initiative can't change during its turn.
    const initChip = getByRole(creature, 'button', { name: /^Init / });
    return expect(initChip).toHaveAttribute('aria-disabled', 'true');
  }

  /** Each Creature's name and its place in the round, as the rail shows it. */
  async assertTurnPositions(expected: [string, string][]) {
    await waitFor(() => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>('.creature-scroll-effect'));
      const actual = rows.map((row) => [
        // The name's own text, without the Active Creature icon's title.
        Array.from(row.querySelector('.creature-name')?.childNodes ?? [])
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent)
          .join(''),
        row.dataset.turn,
      ]);
      expect(actual).toEqual(expected);
    });
  }

  async assertCreatureInactive(name: string) {
    const creature = screen.queryByRole('region', { name: `active creature ${name}` });
    expect(creature).toBeNull();
    const inactiveCreature = screen.queryByRole('region', { name });
    return expect(inactiveCreature).toBeVisible();
  }
}
