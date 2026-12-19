import { render, screen, within } from '@testing-library/react';
import PlayerApp from '../app/PlayerApp';
import type { VersionMismatch } from '../../sharing/playerClient';
import type { ControlledCreature, SharedBattle } from '../../sharing/protocol';

const wolf: ControlledCreature = {
  id: 1,
  name: 'Wolf',
  initiative: 15,
  alive: true,
  conditions: [],
  notes: [],
  shownToPlayers: true,
  hitPointsShownToPlayers: false,
  healthPoints: 9,
  maxHealthPoints: 11,
};

const battle: SharedBattle = {
  battleId: 'B',
  round: 0,
  creatures: [{ ...wolf, shownToPlayers: true, healthPoints: undefined }],
  activeCreatureId: null,
};

const renderPlayer = (versionMismatch: VersionMismatch | null) =>
  render(
    <PlayerApp
      battleId="B"
      status="live"
      battle={battle}
      onRetry={null}
      view={{ creatures: [wolf] }}
      versionMismatch={versionMismatch}
    />,
  );

const wolfCard = () => screen.getByRole('region', { name: /^Wolf/ });

describe('A Player whose version differs from the Dungeon Master', () => {
  it.each([
    ['playerBehind', 'Reload to keep up'],
    ['dungeonMasterBehind', 'The Dungeon Master needs to reload'],
  ] as const)('is told what to do when %s', (mismatch, notice) => {
    renderPlayer(mismatch);
    expect(screen.getByRole('status', { name: 'Version' })).toHaveTextContent(notice);
  });

  it("still watches the Battle, but without their Controller's editing controls", () => {
    renderPlayer('dungeonMasterBehind');
    expect(wolfCard()).not.toHaveTextContent('Yours');
    expect(within(wolfCard()).queryByRole('toolbar')).toBeNull();
  });

  it('edits their Creature once the versions match', () => {
    renderPlayer(null);
    expect(screen.queryByRole('status', { name: 'Version' })).toBeNull();
    expect(wolfCard()).toHaveTextContent('Yours');
    expect(within(wolfCard()).getByRole('toolbar')).toBeInTheDocument();
  });
});
