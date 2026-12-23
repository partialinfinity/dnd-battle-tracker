// What the Share popover holds: the Offline Download's note, the way to start
// sharing, or the Shared Battle's link and controls. Each names the popover.

import { CircleStop, Pause, Play, Radio, TriangleExclamationPoint } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import type { StatusTone } from '../../../display/statusTone';
import ExternalLink from '../ExternalLink';
import CopyLink from './CopyLink';
import { Spinner, StatusDot } from './ShareIcons';
import { displayBattleId } from '../../../sharing/battleId';
import { SUSPENDED_MESSAGE } from '../../../sharing/sharingStatus';

export const HEADING_ID = 'share-popover-heading';

export function OfflineNote() {
  const { host } = new URL(__HOSTED_URL__);
  return (
    <>
      <h2 className="share-popover--heading" id={HEADING_ID}>
        Share with Players
      </h2>
      <p className="share-popover--text">
        The Offline Download can&apos;t share a Battle. To let Players follow along, run it at{' '}
        <ExternalLink url={__HOSTED_URL__}>{host}</ExternalLink>.
      </p>
    </>
  );
}

export function StartSharing({ starting, onStart }: { starting: boolean; onStart: () => void }) {
  return (
    <>
      <h2 className="share-popover--heading" id={HEADING_ID}>
        Share with Players
      </h2>
      <p className="share-popover--text">
        Players follow this battle, read-only, on their own phones. Hidden Creatures stay hidden.
      </p>
      <div className="share-popover--actions">
        <button
          type="button"
          className="share-button share-button__outline"
          onClick={onStart}
          aria-busy={starting}
        >
          {starting ? <Spinner /> : <Radio {...iconProps} size={18} />}
          {starting ? 'Starting…' : 'Start sharing'}
        </button>
      </div>
    </>
  );
}

export function SharedBattlePanel({
  battleId,
  tone,
  link,
  justStarted,
  problem,
  suspended,
  resuming,
  onCopied,
  onSuspend,
  onResume,
  onStop,
}: {
  battleId: string;
  tone: StatusTone;
  /** The share link, once its Battle Key has been derived. */
  link: { href: string; shown: string } | null;
  justStarted: boolean;
  /** What is wrong with sharing, if anything. */
  problem?: string;
  suspended: boolean;
  resuming: boolean;
  onCopied: () => void;
  onSuspend: () => void;
  onResume: () => void;
  onStop: () => void;
}) {
  return (
    <>
      <h2 className="share-popover--heading share-popover--heading__session">
        <StatusDot tone={tone} />
        <span id={HEADING_ID}>Player Session {displayBattleId(battleId)}</span>
      </h2>
      {justStarted && (
        <p className="share-popover--text">Sharing started. Send Players this link.</p>
      )}
      {/* The link opens and copies whole, but its Battle Key is never shown. */}
      {link && (
        <div className="share-link">
          <ExternalLink url={link.href} className="share-link--url">
            {link.shown}
          </ExternalLink>
          <CopyLink url={link.href} onCopied={onCopied} focusTarget />
        </div>
      )}
      {problem && (
        <p className="share-popover--notice">
          <TriangleExclamationPoint {...iconProps} size={18} />
          {problem}
        </p>
      )}
      {suspended && !problem && (
        <p className="share-popover--notice share-popover--notice__quiet">
          <Pause {...iconProps} size={18} />
          {SUSPENDED_MESSAGE}
        </p>
      )}
      <div className="share-popover--actions">
        {suspended ? (
          <button type="button" className="share-button" onClick={onResume} aria-busy={resuming}>
            {resuming ? <Spinner /> : <Play {...iconProps} size={18} />}
            {resuming ? 'Resuming…' : 'Resume'}
          </button>
        ) : (
          <button type="button" className="share-button" onClick={onSuspend}>
            <Pause {...iconProps} size={18} />
            Suspend
          </button>
        )}
        <button type="button" className="share-button share-button__danger" onClick={onStop}>
          <CircleStop {...iconProps} size={18} />
          Stop sharing
        </button>
      </div>
    </>
  );
}
