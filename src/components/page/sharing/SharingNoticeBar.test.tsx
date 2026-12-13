import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BattleManagerContext, { type BattleManagement } from '../../app/BattleManagerContext';
import SharingNoticeBar from './SharingNoticeBar';
import {
  MOVED_MESSAGE,
  REFUSED_MESSAGE,
  TOO_BIG_MESSAGE,
  UNREACHABLE_MESSAGE,
} from '../../../sharing/sharingStatus';
import type { SharingNotice } from '../../../sharing/useDungeonMasterSharing';
import type { SharingState } from '../../../domain/types';

function renderBar(sharing: SharingState, notice: SharingNotice, panelShown = false) {
  const manager = {
    suspendSharing: vi.fn(),
    resumeSharing: vi.fn(async () => {}),
  } as unknown as BattleManagement;
  const onOpen = vi.fn();
  render(
    <BattleManagerContext.Provider value={manager}>
      <SharingNoticeBar sharing={sharing} notice={notice} panelShown={panelShown} onOpen={onOpen} />
    </BattleManagerContext.Provider>,
  );
  return { manager, onOpen };
}

beforeEach(() => vi.stubGlobal('__SHARING__', true));
afterEach(() => vi.unstubAllGlobals());

describe('The sharing notice bar', () => {
  it('says nothing while all is well', () => {
    renderBar('sharing', 'connected');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('offers to resume here once sharing moved to another tab', async () => {
    const user = userEvent.setup();
    const { manager } = renderBar('suspended', 'moved');
    expect(screen.getByRole('status')).toHaveTextContent(MOVED_MESSAGE);
    await user.click(screen.getByRole('button', { name: 'Resume here' }));
    expect(manager.suspendSharing).not.toHaveBeenCalled();
    expect(manager.resumeSharing).toHaveBeenCalled();
  });

  it('tries again by suspending and resuming once the relay refused', async () => {
    const user = userEvent.setup();
    const { manager } = renderBar('sharing', 'refused');
    expect(screen.getByRole('status')).toHaveTextContent(REFUSED_MESSAGE);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(manager.suspendSharing).toHaveBeenCalled();
    expect(manager.resumeSharing).toHaveBeenCalled();
  });

  it.each([
    ['tooBig', TOO_BIG_MESSAGE],
    ['unreachable', UNREACHABLE_MESSAGE],
  ] as const)('has no action when %s', (notice, message) => {
    renderBar('sharing', notice);
    expect(screen.getByRole('status')).toHaveTextContent(message);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('opens the Share popover from its text', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderBar('sharing', 'tooBig');
    await user.click(screen.getByRole('button', { name: TOO_BIG_MESSAGE }));
    expect(onOpen).toHaveBeenCalled();
  });

  it('stays out of the way while the popover is open', () => {
    renderBar('sharing', 'tooBig', true);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
