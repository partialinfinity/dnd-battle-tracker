import { KeyRound, Link2Off, LoaderCircle, Pause, RotateCcw, Square, Unplug } from 'lucide-react';
import type { ReactNode } from 'react';
import { iconProps } from '../glyphs/iconProps';
import { sessionStatus, type PlayerViewStatus } from '../../display/playerSession';

const icons: Partial<Record<PlayerViewStatus, ReactNode>> = {
  connecting: <LoaderCircle {...iconProps} size={18} />,
  waiting: <Pause {...iconProps} size={18} />,
  stopped: <Square {...iconProps} size={18} />,
  unreachable: <Unplug {...iconProps} size={18} />,
  badlink: <Link2Off {...iconProps} size={18} />,
  outdated: <Link2Off {...iconProps} size={18} />,
  unreadable: <KeyRound {...iconProps} size={18} />,
};

/**
 * Anything but Live: the Dungeon Master's slim notice bar under the toolbar,
 * saying what's wrong, with Retry when the battle can't be reached.
 */
export default function PlayerNotice({
  status,
  onRetry,
}: {
  status: PlayerViewStatus;
  onRetry: (() => void) | null;
}) {
  const { notice, tone } = sessionStatus(status);
  return (
    <div className={`sharing-notice ${notice ? 'sharing-notice__open' : ''}`}>
      <div className="sharing-notice--inner">
        {notice && (
          <div
            role={tone === 'problem' ? 'alert' : 'status'}
            className={`sharing-notice--bar player-notice player-notice__${tone}`}
          >
            {icons[status]}
            <p className="player-notice--text">
              {notice.body ? (
                <>
                  <b>{notice.title}.</b> {notice.body}
                </>
              ) : (
                <b>{notice.title}</b>
              )}
            </p>
            {notice.retry && onRetry && (
              <button type="button" className="sharing-notice--action" onClick={onRetry}>
                <RotateCcw {...iconProps} size={16} />
                Retry
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
