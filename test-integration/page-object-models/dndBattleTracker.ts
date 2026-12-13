import type { UserEvent } from '@testing-library/user-event';
import {
  render,
  screen,
  getByText,
  getAllByText,
  getByRole,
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
    const creatureNames = creatures.map((creature) => getByRole(creature, 'heading').textContent);
    return expect(creatureNames).toEqual(expectedCreatureNames);
  }

  async assertUnselectedCreatureList(expectedCreatureNames: string[]) {
    const main = await screen.findByRole('main');
    const checkboxes = await findAllByRole(main, 'checkbox');
    // Unselected creatures are checkboxes holding the creature's name; the Select tool is not.
    const creatures = checkboxes.filter((checkbox) => queryByRole(checkbox, 'heading'));
    const creatureNames = creatures.map((creature) => getByRole(creature, 'heading').textContent);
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
      const hpValue = getByText(creature, `HP ${hp}`);
      expect(hpValue).toBeVisible();
    }

    if (ac) {
      const acValue = getByText(creature, `AC ${ac}`);
      expect(acValue).toBeVisible();
    }

    if (note) {
      const noteValue = getByText(creature, note);
      expect(noteValue).toBeVisible();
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
    const screenText = getAllByText(
      creature,
      (_, element) => element?.textContent === 'Initiative',
    );
    return expect(screenText.length).toBeGreaterThan(0);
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
