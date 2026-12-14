import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReleaseRibbon from './ReleaseRibbon';
import ControlContext, { type ControlManagement } from '../../app/ControlContext';

function renderRibbon(releases: ControlManagement['releases']) {
  const control: ControlManagement = {
    players: [],
    controlledCount: () => 0,
    grant: vi.fn(),
    revoke: vi.fn(),
    releases,
    giveBack: vi.fn(),
    dismissRelease: vi.fn(),
  };
  render(
    <ControlContext.Provider value={control}>
      <ReleaseRibbon creatureId={4} name="Wolf" />
    </ControlContext.Provider>,
  );
  return control;
}

const alice = { playerId: 'a', displayName: 'Alice', highWaterMark: 3 };

describe("A card's release ribbon", () => {
  it('says who released Control', () => {
    renderRibbon({ 4: alice });
    expect(screen.getByRole('status')).toHaveTextContent('Alice released Control');
  });

  it('calls a Player with no name Unnamed Player', () => {
    renderRibbon({ 4: { ...alice, displayName: '' } });
    expect(screen.getByRole('status')).toHaveTextContent('Unnamed Player released Control');
  });

  it('gives Control back, or goes when dismissed', async () => {
    const user = userEvent.setup();
    const control = renderRibbon({ 4: alice });
    await user.click(screen.getByRole('button', { name: 'Give back Control of Wolf to Alice' }));
    expect(control.giveBack).toHaveBeenCalledWith(4);
    await user.click(
      screen.getByRole('button', { name: 'Dismiss: Alice released Control of Wolf' }),
    );
    expect(control.dismissRelease).toHaveBeenCalledWith(4);
  });

  it('shows nothing when no one released Control of the Creature', () => {
    renderRibbon({ 5: alice });
    expect(screen.queryByRole('status')).toBeNull();
  });
});
