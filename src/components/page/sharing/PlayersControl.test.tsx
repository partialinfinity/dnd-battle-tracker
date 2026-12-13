import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayersControl from './PlayersControl';
import type { Roster } from '../../../sharing/roster';

const renderPlayers = (roster: Roster) => render(<PlayersControl roster={roster} />);

describe('The Players button', () => {
  it('counts the Players heard from', () => {
    renderPlayers([
      { playerId: 'a', displayName: 'Alice' },
      { playerId: 'b', displayName: '' },
    ]);
    expect(screen.getByRole('button', { name: 'Players 2' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
  });

  it('opens the Players panel, listing who has joined', async () => {
    const user = userEvent.setup();
    renderPlayers([
      { playerId: 'Xy3_aaaa', displayName: 'Alice' },
      { playerId: 'b', displayName: '' },
      { playerId: 'Qr9-cccc', displayName: 'Alice' },
    ]);
    await user.click(screen.getByRole('button', { name: 'Players 3' }));
    const panel = screen.getByRole('dialog', { name: 'Players' });
    const joined = within(panel).getByRole('list', { name: 'Also joined' });
    expect(
      within(joined)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Alice · Xy3_', 'Unnamed Player', 'Alice · Qr9-']);
  });

  it('shows a display name as plain text', async () => {
    const user = userEvent.setup();
    renderPlayers([{ playerId: 'a', displayName: '<b>Alice</b>' }]);
    await user.click(screen.getByRole('button', { name: 'Players 1' }));
    expect(screen.getByRole('listitem')).toHaveTextContent('<b>Alice</b>');
  });

  it('says so when nobody has joined yet', async () => {
    const user = userEvent.setup();
    renderPlayers([]);
    await user.click(screen.getByRole('button', { name: 'Players 0' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('No Players have joined yet.');
  });

  it('closes on Escape and gives focus back to the button', async () => {
    const user = userEvent.setup();
    renderPlayers([]);
    await user.click(screen.getByRole('button', { name: 'Players 0' }));
    await user.keyboard('{Escape}');
    const button = screen.getByRole('button', { name: 'Players 0' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
});
