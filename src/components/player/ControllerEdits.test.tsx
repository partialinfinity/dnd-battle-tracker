import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayerApp from '../app/PlayerApp';
import { PENDING_FOR } from './usePendingIntents';
import type { PlayerViewStatus } from '../../display/playerSession';
import type {
  ControlledCreature,
  ControllerIntent,
  ControllerView,
  SharedBattle,
} from '../../sharing/protocol';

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
  temporaryHealthPoints: null,
  armorClass: 13,
};

const view: ControllerView = { creatures: [wolf] };

const shared = (round = 1): SharedBattle => ({
  battleId: 'B',
  round,
  creatures: [{ ...wolf, shownToPlayers: true, healthPoints: undefined }],
  activeCreatureId: null,
});

function renderController({
  status = 'live',
  onIntent = vi.fn(() => true),
}: { status?: PlayerViewStatus; onIntent?: (intent: ControllerIntent) => boolean } = {}) {
  const props = { battleId: 'B', onRetry: null, view, onIntent };
  const result = render(<PlayerApp {...props} status={status} battle={shared()} />);
  return {
    onIntent,
    rerenderWith: (next: { status?: PlayerViewStatus; battle?: SharedBattle }) =>
      result.rerender(
        <PlayerApp {...props} status={next.status ?? status} battle={next.battle ?? shared()} />,
      ),
  };
}

const card = () => screen.getByRole('region', { name: /^Wolf/ });
const hpInput = () => within(card()).getByRole('textbox', { name: /Damage or heal Wolf/ });

describe("A Controller's HP field", () => {
  it('sends one damage intent when submitted with Enter, and one heal with Shift+Enter', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await user.type(hpInput(), '7{Enter}');
    expect(onIntent).toHaveBeenCalledTimes(1);
    expect(onIntent).toHaveBeenLastCalledWith({ op: 'damage', creatureId: 1, amount: 7 });
    await user.type(hpInput(), '2{Shift>}{Enter}{/Shift}');
    expect(onIntent).toHaveBeenLastCalledWith({ op: 'heal', creatureId: 1, amount: 2 });
  });

  it('sends nothing per keystroke, and nothing it would refuse', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await user.type(hpInput(), '12');
    expect(onIntent).not.toHaveBeenCalled();
    await user.clear(hpInput());
    await user.type(hpInput(), 'lots{Enter}');
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('says the change was sent, not that it was made', async () => {
    const user = userEvent.setup();
    renderController();
    await user.type(hpInput(), '7{Enter}');
    expect(within(card()).getByRole('status')).toHaveTextContent('Sent: damage 7');
  });

  it("keeps the amount, and says so, when it couldn't be sent", async () => {
    const user = userEvent.setup();
    renderController({ onIntent: vi.fn(() => false) });
    await user.type(hpInput(), '7{Enter}');
    expect(hpInput()).toHaveValue('7');
    expect(within(card()).getByRole('status')).toHaveTextContent(
      "Not sent: the Dungeon Master can't be reached",
    );
  });

  it('shows the HP field and every menu the Dungeon Master has', () => {
    renderController();
    const toolbar = within(card()).getByRole('toolbar', { name: 'Wolf toolbar' });
    expect(
      within(toolbar)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label') ?? b.textContent),
    ).toEqual([
      'Damage Wolf',
      'Heal Wolf',
      'Hit point options',
      'Conditions',
      'Notes',
      'Spells & Abilities',
      'More',
    ]);
  });
});

describe('Sending HP…', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  const send = async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.type(hpInput(), '7{Enter}');
  };

  it('shows on the ribbon until the next Shared Battle', async () => {
    const { rerenderWith } = renderController();
    await send();
    expect(card()).toHaveTextContent('Sending HP…');
    rerenderWith({ battle: shared() });
    expect(card()).not.toHaveTextContent('Sending HP…');
  });

  it('goes after a few seconds, with no Shared Battle', async () => {
    renderController();
    await send();
    act(() => vi.advanceTimersByTime(PENDING_FOR));
    expect(card()).not.toHaveTextContent('Sending HP…');
  });

  it('goes when the Dungeon Master is away', async () => {
    const { rerenderWith } = renderController();
    await send();
    rerenderWith({ status: 'waiting' });
    expect(card()).not.toHaveTextContent('Sending HP…');
  });

  it("doesn't show when nothing was sent", async () => {
    renderController({ onIntent: vi.fn(() => false) });
    await send();
    expect(card()).not.toHaveTextContent('Sending HP…');
  });
});

describe('With the Dungeon Master away or Suspended', () => {
  it('says so on the ribbon, and the HP field greys out and sends nothing', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ status: 'waiting' });
    expect(card()).toHaveTextContent('Paused: the Dungeon Master is away');
    expect(within(card()).getByRole('button', { name: 'Damage Wolf' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.type(hpInput(), '7{Enter}');
    await user.click(within(card()).getByRole('button', { name: 'Damage Wolf' }));
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('comes back with the Dungeon Master', () => {
    const { rerenderWith } = renderController({ status: 'waiting' });
    rerenderWith({ status: 'live' });
    expect(card()).not.toHaveTextContent('Paused');
    expect(within(card()).getByRole('button', { name: 'Damage Wolf' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
  });
});
