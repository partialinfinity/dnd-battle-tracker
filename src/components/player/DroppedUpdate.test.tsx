import { render, screen } from '@testing-library/react';
import PlayerApp from '../app/PlayerApp';
import type { SharedBattle } from '../../sharing/protocol';

const BATTLE_ID = '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40';

const battle: SharedBattle = {
  battleId: BATTLE_ID,
  round: 1,
  activeCreatureId: 0,
  creatures: [
    {
      id: 0,
      name: 'Goblin',
      alive: true,
      conditions: [],
      notes: [],
      shownToPlayers: true,
      hitPointsShownToPlayers: false,
    },
  ],
};

const show = (droppedUpdate: boolean) =>
  render(
    <PlayerApp
      battleId={BATTLE_ID}
      status="live"
      battle={battle}
      onRetry={null}
      droppedUpdate={droppedUpdate}
    />,
  );

describe('An update the Player couldn’t read', () => {
  it('says so quietly, with the last good battle still on screen', () => {
    show(true);
    expect(screen.getByRole('status', { name: 'Update' })).toHaveTextContent(
      "An update from the Dungeon Master couldn't be read",
    );
    expect(screen.getAllByText('Goblin').length).toBeGreaterThan(0);
  });

  it('says nothing once a good one arrives', () => {
    show(false);
    expect(screen.queryByRole('status', { name: 'Update' })).toBeNull();
  });
});
