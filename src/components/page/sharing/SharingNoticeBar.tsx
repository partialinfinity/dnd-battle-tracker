// A sharing problem, while the Share popover is closed: a slim bar under the
// toolbar. Its text opens the popover; moved and refused have their own action.

import { useContext } from 'react';
import { LoaderCircle, TriangleExclamationPoint } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import BattleManagerContext from '../../app/BattleManagerContext';
import { sharingNotice, type SharingNoticeInfo } from '../../../sharing/sharingStatus';
import type { SharingNotice } from '../../../sharing/useDungeonMasterSharing';
import type { SharingState } from '../../../domain/types';
import usePending from './usePending';
import usePresence from '../../widgets/usePresence';

const BAR_EXIT = 150;

const actionLabels = { resume: 'Resume here', retry: 'Try again' } as const;

export default function SharingNoticeBar({
  sharing,
  notice,
  panelShown,
  onOpen,
}: {
  sharing: SharingState;
  notice: SharingNotice;
  panelShown: boolean;
  onOpen: () => void;
}) {
  const battleManager = useContext(BattleManagerContext)!;
  const [busy, run] = usePending();
  const problem = __SHARING__ ? sharingNotice(sharing, notice) : null;
  const shown = !!problem && !panelShown;
  const [mounted, leaving] = usePresence(shown, BAR_EXIT);

  // While leaving, the bar keeps showing what it said.
  const shownProblem: SharingNoticeInfo | null = problem;

  const act = (action: NonNullable<SharingNoticeInfo['action']>) =>
    run(async () => {
      // Try again starts the connection afresh: suspend, then resume.
      if (action === 'retry') battleManager.suspendSharing();
      await battleManager.resumeSharing();
    });

  return (
    <div className={`sharing-notice ${mounted && !leaving ? 'sharing-notice__open' : ''}`}>
      <div className="sharing-notice--inner">
        {mounted && shownProblem && (
          <div role="status" className="sharing-notice--bar">
            <TriangleExclamationPoint {...iconProps} size={18} />
            <button type="button" className="sharing-notice--text" onClick={onOpen}>
              {shownProblem.text}
            </button>
            {shownProblem.action && (
              <button
                type="button"
                className="sharing-notice--action"
                onClick={() => act(shownProblem.action!)}
                aria-busy={busy}
              >
                {busy && <LoaderCircle {...iconProps} size={16} className="share-spinner" />}
                {busy ? 'Retrying…' : actionLabels[shownProblem.action]}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
