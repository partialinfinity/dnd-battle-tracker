import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import BattleManagerContext, { type BattleManagement } from '../../app/BattleManagerContext';
import ShareControl, { OFFLINE_NAME } from './ShareControl';
import type { SharingNotice } from '../../../sharing/useDungeonMasterSharing';
import type { SharingState } from '../../../domain/types';

const BATTLE_ID = '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40';
const BATTLE_KEY = 'F4XodqcqClIBOd3s07y0XVI6b85mLWcdb5iFPF9oN6g';
const FULL_LINK = `http://localhost:3000/?battle=${BATTLE_ID}#key=${BATTLE_KEY}`;

function battleManager(overrides: Partial<BattleManagement> = {}): BattleManagement {
  return {
    startSharing: vi.fn(async () => true),
    suspendSharing: vi.fn(),
    resumeSharing: vi.fn(async () => {}),
    stopSharing: vi.fn(async () => {}),
    resetBattle: vi.fn(),
    saveBattle: vi.fn(),
    loadBattle: vi.fn(async () => {}),
    ...overrides,
  };
}

function Harness({
  sharing,
  notice = null,
  manager,
}: {
  sharing: SharingState;
  notice?: SharingNotice;
  manager: BattleManagement;
}) {
  const [open, setOpen] = useState(false);
  const [justStarted, setJustStarted] = useState(false);
  return (
    <BattleManagerContext.Provider value={manager}>
      <ShareControl
        sharing={sharing}
        notice={notice}
        battleId={sharing === 'notShared' ? undefined : BATTLE_ID}
        battleKey={sharing === 'notShared' ? null : BATTLE_KEY}
        open={open}
        justStarted={justStarted && sharing !== 'notShared'}
        onOpen={() => setOpen(true)}
        onClose={() => {
          setOpen(false);
          setJustStarted(false);
        }}
        onStarted={() => setJustStarted(true)}
      />
    </BattleManagerContext.Provider>
  );
}

function renderShare(
  sharing: SharingState,
  notice: SharingNotice = null,
  manager = battleManager(),
) {
  const view = render(<Harness sharing={sharing} notice={notice} manager={manager} />);
  return {
    ...view,
    manager,
    rerenderWith: (next: SharingState, nextNotice: SharingNotice = null) =>
      view.rerender(<Harness sharing={next} notice={nextNotice} manager={manager} />),
  };
}

const shareButton = () => screen.getByRole('button', { name: /^Shar/ });

beforeEach(() => {
  vi.stubGlobal('__SHARING__', true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('The Share button', () => {
  it.each([
    ['notShared', null, 'Share: Sharing Off'],
    ['sharing', 'connected', 'Sharing: Live'],
    ['suspended', null, 'Sharing: Suspended'],
    ['suspended', 'moved', 'Sharing Problem: In another tab'],
    ['sharing', 'unreachable', 'Sharing Problem: Not reaching Players'],
  ] as const)('is named for the sharing state %s / %s', (sharing, notice, name) => {
    renderShare(sharing, notice);
    const button = screen.getByRole('button', { name });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('follows the sharing state as it changes, and announces it', () => {
    const { rerenderWith } = renderShare('sharing', 'connected');
    rerenderWith('suspended');
    expect(screen.getByRole('button', { name: 'Sharing: Suspended' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Sharing: Suspended');
  });

  it('says the Offline Download cannot share, and links to the hosted app', async () => {
    vi.stubGlobal('__SHARING__', false);
    vi.stubGlobal('__OFFLINE__', true);
    const user = userEvent.setup();
    renderShare('notShared');
    await user.click(screen.getByRole('button', { name: OFFLINE_NAME }));
    const dialog = screen.getByRole('dialog', { name: 'Share with Players' });
    expect(dialog).toHaveTextContent("The Offline Download can't share a Battle");
    expect(screen.getByRole('link', { name: 'dnd-battle-tracker.example' })).toHaveAttribute(
      'href',
      'https://dnd-battle-tracker.example',
    );
  });
});

describe('The Share popover', () => {
  it('opens from the button and starts sharing, then says so', async () => {
    const user = userEvent.setup();
    const { manager, rerenderWith } = renderShare('notShared');
    await user.click(shareButton());
    expect(screen.getByRole('dialog', { name: 'Share with Players' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Start sharing' }));
    expect(manager.startSharing).toHaveBeenCalled();
    rerenderWith('sharing', 'connected');

    const dialog = screen.getByRole('dialog', { name: 'Player Session 6J1N-FPRM-G2BH' });
    expect(dialog).toHaveTextContent('Sharing started. Send Players this link.');
    expect(screen.getByRole('button', { name: 'Copy link' })).toHaveFocus();
  });

  it('closes on Escape and gives focus back to the button', async () => {
    const user = userEvent.setup();
    renderShare('sharing', 'connected');
    await user.click(shareButton());
    expect(screen.getByRole('dialog')).toBeVisible();
    await user.keyboard('{Escape}');
    expect(shareButton()).toHaveAttribute('aria-expanded', 'false');
    expect(shareButton()).toHaveFocus();
  });

  it('closes on a click outside', async () => {
    const user = userEvent.setup();
    renderShare('sharing', 'connected');
    await user.click(shareButton());
    await user.click(document.body);
    expect(shareButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('confirms in place when the link is copied', async () => {
    const user = userEvent.setup();
    renderShare('sharing', 'connected');
    await user.click(shareButton());
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(screen.getByRole('button', { name: 'Link copied' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Link copied');
    expect(await window.navigator.clipboard.readText()).toBe(FULL_LINK);
  });

  it('shows the link with the short Battle ID and its key hidden, but opens it whole', async () => {
    const user = userEvent.setup();
    renderShare('sharing', 'connected');
    await user.click(shareButton());
    const link = screen.getByRole('link');
    expect(link).toHaveTextContent('localhost:3000/?battle=6J1N-FPRM-G2BH#•••');
    expect(link).toHaveAttribute('href', FULL_LINK);
    expect(screen.getByRole('dialog')).not.toHaveTextContent(BATTLE_KEY);
  });

  it('suspends, and resumes once Suspended', async () => {
    const user = userEvent.setup();
    const { manager, rerenderWith } = renderShare('sharing', 'connected');
    await user.click(shareButton());
    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    expect(manager.suspendSharing).toHaveBeenCalled();

    rerenderWith('suspended');
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Sharing is Suspended: Players keep the last view they saw.',
    );
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    expect(manager.resumeSharing).toHaveBeenCalled();
  });

  it('asks before it stops sharing', async () => {
    const user = userEvent.setup();
    const { manager } = renderShare('sharing', 'connected');
    await user.click(shareButton());
    await user.click(screen.getByRole('button', { name: 'Stop sharing' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Are you sure you want to stop sharing the battle?',
    );
    expect(manager.stopSharing).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Yes' }));
    expect(manager.stopSharing).toHaveBeenCalled();
  });

  it('shows the Starting… spinner only once starting takes over 300ms', async () => {
    vi.useFakeTimers();
    let finish = (_: boolean) => {};
    const manager = battleManager({
      startSharing: vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve))),
    });
    renderShare('notShared', null, manager);
    fireEvent.click(shareButton());
    fireEvent.click(screen.getByRole('button', { name: 'Start sharing' }));

    act(() => vi.advanceTimersByTime(299));
    expect(screen.queryByText('Starting…')).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('button', { name: 'Starting…' })).toHaveAttribute('aria-busy', 'true');

    await act(async () => finish(true));
    expect(screen.queryByText('Starting…')).toBeNull();
  });
});
