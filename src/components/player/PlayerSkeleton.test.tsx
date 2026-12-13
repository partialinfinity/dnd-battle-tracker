import { act, render, screen } from '@testing-library/react';
import PlayerApp from '../app/PlayerApp';
import { SKELETON_DELAY } from './PlayerSkeleton';

describe('Joining a Player Session', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const connecting = () =>
    render(
      <PlayerApp
        battleId="6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40"
        status="connecting"
        battle={null}
        onRetry={null}
      />,
    );

  it('shows no skeleton cards for the first 300ms, so a quick join never flashes them', () => {
    connecting();
    act(() => vi.advanceTimersByTime(SKELETON_DELAY - 1));
    expect(screen.queryAllByTestId('skeleton-card')).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent(
      "Joining the battle. Connecting to the Dungeon Master's battle…",
    );
  });

  it('shows skeleton cards once 300ms have passed', () => {
    connecting();
    act(() => vi.advanceTimersByTime(SKELETON_DELAY));
    expect(screen.getAllByTestId('skeleton-card')).toHaveLength(4);
  });

  it('shows the status pill and no battle while connecting', () => {
    connecting();
    expect(screen.getByRole('banner')).toHaveTextContent('Session: Connecting…');
    expect(screen.queryByRole('region', { name: 'Now and up next' })).toBeNull();
  });
});
