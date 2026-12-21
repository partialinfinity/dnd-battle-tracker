import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ControllerPill from './ControllerPill';
import ControlContext, { type ControlManagement } from '../../app/ControlContext';
import type { Creature } from '../../../domain/types';

const wolf: Creature = {
  id: 4,
  name: 'Wolf',
  alive: true,
  conditions: [],
  notes: [],
  locked: false,
  shownToPlayers: true,
  hitPointsShownToPlayers: false,
};

function renderPill(creature: Creature) {
  const control: ControlManagement = {
    players: [
      { playerId: 'a', displayName: 'Alice', controller: true, heard: true },
      { playerId: 'b', displayName: 'Bob', controller: true, heard: false },
      { playerId: 'c', displayName: '', controller: false, heard: true },
    ],
    controlledCount: (playerId) => ({ a: 2, b: 1 })[playerId] ?? 0,
    grant: vi.fn(),
    revoke: vi.fn(),
    releases: {},
    giveBack: vi.fn(),
    dismissRelease: vi.fn(),
  };
  render(
    <ControlContext.Provider value={control}>
      <ControllerPill creature={creature} />
    </ControlContext.Provider>,
  );
  return control;
}

describe("A card's Controller pill", () => {
  it('offers to grant Control when nobody holds it', () => {
    renderPill(wolf);
    expect(
      screen.getByRole('button', { name: 'Grant Control of Wolf to a Player' }),
    ).toHaveTextContent('Player');
  });

  it('names the Controller when someone holds it', () => {
    renderPill({ ...wolf, controllerId: 'a' });
    expect(screen.getByRole('button', { name: 'Wolf Controlled by Alice · a' })).toHaveTextContent(
      'Alice · a',
    );
  });

  it('picks from the roster, each Player with a status, and moves Control on a pick', async () => {
    const user = userEvent.setup();
    const control = renderPill({ ...wolf, controllerId: 'a' });
    await user.click(screen.getByRole('button', { name: 'Wolf Controlled by Alice · a' }));
    const picker = screen.getByRole('menu', { name: 'Who Controls Wolf?' });
    expect(
      within(picker)
        .getAllByRole('menuitemradio')
        .map((option) => option.textContent),
    ).toEqual([
      'Revoke ControlDungeon Master only',
      'Alice · aControls 2',
      'Bob · bnot heard from since reload',
      'Unnamed Player · cjoined',
    ]);
    await user.click(within(picker).getByRole('menuitemradio', { name: /Bob/ }));
    expect(control.grant).toHaveBeenCalledWith(4, 'b');
  });

  it('moves through the roster with the arrow keys, from the Controller, and picks with Enter', async () => {
    const user = userEvent.setup();
    const control = renderPill({ ...wolf, controllerId: 'a' });
    await user.click(screen.getByRole('button', { name: 'Wolf Controlled by Alice · a' }));
    expect(screen.getByRole('menuitemradio', { name: /^Alice/ })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemradio', { name: /^Bob/ })).toHaveFocus();
    await user.keyboard('{End}{ArrowDown}');
    expect(screen.getByRole('menuitemradio', { name: /^Revoke Control/ })).toHaveFocus();
    await user.keyboard('{ArrowUp}{Enter}');
    expect(control.grant).toHaveBeenCalledWith(4, 'c');
    expect(screen.getByRole('button', { name: 'Wolf Controlled by Alice · a' })).toHaveFocus();
  });

  it('revokes Control without asking', async () => {
    const user = userEvent.setup();
    const control = renderPill({ ...wolf, controllerId: 'a' });
    await user.click(screen.getByRole('button', { name: 'Wolf Controlled by Alice · a' }));
    await user.click(screen.getByRole('menuitemradio', { name: /Revoke Control/ }));
    expect(control.revoke).toHaveBeenCalledWith(4);
  });

  it('offers Nobody, not Revoke, when nobody holds it', async () => {
    const user = userEvent.setup();
    renderPill(wolf);
    await user.click(screen.getByRole('button', { name: 'Grant Control of Wolf to a Player' }));
    expect(screen.getByRole('menuitemradio', { name: /Nobody/ })).toBeChecked();
  });

  it('is absent when the Battle is not shared', () => {
    render(<ControllerPill creature={wolf} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
