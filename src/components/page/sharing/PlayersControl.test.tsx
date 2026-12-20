import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayersControl from './PlayersControl';
import type { RosterPlayer } from '../../../sharing/roster';
import type { Creature } from '../../../domain/types';

const player = (playerId: string, displayName: string, more: Partial<RosterPlayer> = {}) => ({
  playerId,
  displayName,
  controller: false,
  heard: true,
  ...more,
});

const creature = (id: number, name: string, more: Partial<Creature> = {}): Creature => ({
  id,
  name,
  alive: true,
  conditions: [],
  notes: [],
  locked: false,
  shownToPlayers: true,
  hitPointsShownToPlayers: false,
  ...more,
});

function renderPlayers(players: RosterPlayer[], creatures: Creature[] = []) {
  const onGrant = vi.fn();
  const onRevoke = vi.fn();
  render(
    <PlayersControl
      players={players}
      creatures={creatures}
      onGrant={onGrant}
      onRevoke={onRevoke}
    />,
  );
  return { onGrant, onRevoke };
}

// A list's own Player rows, not the chips nested in them.
const rows = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .filter((item) => item.parentElement === list);

const open = async (count: number) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: `Players ${count}` }));
  return { user, panel: screen.getByRole('dialog', { name: 'Players' }) };
};

describe('The Players button', () => {
  it('counts the Players heard from', () => {
    renderPlayers([player('a', 'Alice'), player('b', '')]);
    expect(screen.getByRole('button', { name: 'Players 2' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
  });

  it('opens the Players panel, listing who has joined', async () => {
    renderPlayers([player('Xy3_aaaa', 'Alice'), player('b', ''), player('Qr9-cccc', 'Alice')]);
    const { panel } = await open(3);
    const joined = within(panel).getByRole('list', { name: 'Also joined' });
    expect(rows(joined).map((item) => within(item).getByTestId('player-name').textContent)).toEqual(
      ['Alice · Xy3_', 'Unnamed Player · b', 'Alice · Qr9-'],
    );
  });

  it('shows a display name as plain text', async () => {
    renderPlayers([player('a', '<b>Alice</b>')]);
    const { panel } = await open(1);
    expect(within(panel).getByTestId('player-name')).toHaveTextContent('<b>Alice</b>');
  });

  it('says so when nobody has joined yet', async () => {
    renderPlayers([]);
    const { panel } = await open(0);
    expect(panel).toHaveTextContent('No Players have joined yet.');
  });

  it('closes on Escape and gives focus back to the button', async () => {
    renderPlayers([]);
    const { user } = await open(0);
    await user.keyboard('{Escape}');
    const button = screen.getByRole('button', { name: 'Players 0' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
});

describe('Controllers in the Players panel', () => {
  const creatures = [
    creature(0, 'Wolf', { controllerId: 'a' }),
    creature(1, 'Owl', { shownToPlayers: false }),
    creature(2, 'Ogre', { controllerId: 'b' }),
  ];
  const players = [
    player('a', 'Alice', { controller: true }),
    player('b', 'Bob', { controller: true, heard: false }),
    player('c', 'Cy'),
  ];

  it('lists Controllers first, with their Creatures as chips, then the rest', async () => {
    renderPlayers(players, creatures);
    const { panel } = await open(3);
    const controllers = within(panel).getByRole('list', { name: 'Controllers' });
    const [alice, bob] = rows(controllers);
    expect(alice).toHaveTextContent('Alice');
    expect(within(alice).getByRole('button', { name: 'Revoke Control of Wolf' })).toBeVisible();
    expect(bob).toHaveTextContent('not heard from since reload');
    expect(within(panel).getByRole('list', { name: 'Also joined' })).toHaveTextContent('Cy');
  });

  it('revokes Control from a chip, without asking', async () => {
    const { onRevoke } = renderPlayers(players, creatures);
    const { user, panel } = await open(3);
    await user.click(within(panel).getByRole('button', { name: 'Revoke Control of Wolf' }));
    expect(onRevoke).toHaveBeenCalledWith(0);
  });

  it('grants Control from a checklist of every Creature, saying which are hidden or held', async () => {
    const { onGrant, onRevoke } = renderPlayers(players, creatures);
    const { user, panel } = await open(3);
    const cy = within(within(panel).getByRole('list', { name: 'Also joined' })).getByRole(
      'listitem',
    );
    await user.click(within(cy).getByRole('button', { name: 'Grant Control…' }));
    const checklist = within(cy).getByRole('group', { name: 'Grant Cy · c Control' });

    expect(within(checklist).getByRole('checkbox', { name: /Owl/ })).toHaveAccessibleName(
      'Owl hidden',
    );
    expect(within(checklist).getByRole('checkbox', { name: /Wolf/ })).toHaveAccessibleName(
      'Wolf Alice · a → moves',
    );
    await user.click(within(checklist).getByRole('checkbox', { name: /Owl/ }));
    expect(onGrant).toHaveBeenCalledWith(1, 'c');

    // A Creature the Player holds is ticked; unticking it revokes.
    const [alice] = rows(within(panel).getByRole('list', { name: 'Controllers' }));
    await user.click(within(alice).getByRole('button', { name: 'Grant Control…' }));
    await user.click(within(alice).getByRole('checkbox', { name: /^Wolf/ }));
    expect(onRevoke).toHaveBeenCalledWith(0);
  });
});
