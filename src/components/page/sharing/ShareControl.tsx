// The toolbar's Share button and its popover (a bottom sheet on a phone): the
// one place the Dungeon Master starts, suspends, resumes and stops sharing.

import { useLayoutEffect, useRef, useState } from 'react';
import { Radio, X } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import { useBattleManager } from '../../app/BattleManagerContext';
import AlertDialog from '../../widgets/AlertDialog';
import Sheet from '../../widgets/Sheet';
import { HEADING_ID, OfflineNote, SharedBattlePanel, StartSharing } from './SharePanels';
import { StatusDot } from './ShareIcons';
import { shareLink } from '../../../sharing/shareLink';
import type { BattleKeyText } from '../../../sharing/battleKey';
import { sharingNotice, sharingStatus } from '../../../sharing/sharingStatus';
import type { SharingNotice } from '../../../sharing/useDungeonMasterSharing';
import type { SharingState } from '../../../domain/types';
import usePending from './usePending';
import type { SharePanel } from './useSharePanel';
import usePresence, { POPOVER_EXIT } from '../../widgets/usePresence';
import { useControlledPopover } from '../../widgets/usePopover';

export const OFFLINE_NAME = 'Share: Sharing Off in the Offline Download';

type ShareControlProps = SharePanel & {
  sharing: SharingState;
  notice: SharingNotice;
  battleId?: string;
  /** The Battle Key for the share link, once it has been derived. */
  battleKey?: BattleKeyText | null;
};

/** What is announced politely: `status` each time it changes, the first aside, or what is set. */
function useAnnouncement(status: string) {
  const [announcement, setAnnouncement] = useState('');
  const [lastStatus, setLastStatus] = useState(status);
  if (lastStatus !== status) {
    setLastStatus(status);
    setAnnouncement(status);
  }
  return [announcement, setAnnouncement] as const;
}

export default function ShareControl({
  sharing,
  notice,
  battleId,
  battleKey,
  open,
  justStarted,
  onOpen,
  onClose,
  onStarted,
}: ShareControlProps) {
  const battleManager = useBattleManager();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [confirmingStop, setConfirmingStop] = useState(false);
  // Kept here, so closing the popover meanwhile loses neither.
  const [starting, runStart] = usePending();
  const [resuming, runResume] = usePending();
  const shown = open || justStarted;
  const [mounted, leaving] = usePresence(shown, POPOVER_EXIT);

  const offline = __OFFLINE__;
  const status = sharingStatus(sharing, notice);
  const name = offline ? OFFLINE_NAME : status.name;
  const off = offline || sharing === 'notShared';
  const sharedId = off ? undefined : battleId;
  const [announcement, setAnnouncement] = useAnnouncement(name);

  // Escape or a click outside closes it. The stop confirmation is inside.
  const { close, wrapperRef, buttonRef } = useControlledPopover<HTMLDivElement>(shown, onClose);

  // Focus moves into the popover when it opens, and to Copy link once
  // sharing starts (Start sharing is gone by then).
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!shown || !dialog || dialog.contains(document.activeElement)) return;
    const target =
      dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog.querySelector('button');
    target?.focus();
  }, [shown, sharing, battleKey]);

  const start = () =>
    runStart(async () => {
      if (await battleManager.startSharing()) onStarted();
    });

  return (
    <div className="share" ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className={`share--button share--button__${offline ? 'idle' : status.tone}`}
        aria-label={name}
        title={name}
        aria-expanded={shown}
        aria-haspopup="dialog"
        aria-controls={mounted ? 'share-popover' : undefined}
        onClick={() => (shown ? close(false) : onOpen())}
      >
        <span className="share--desktop">
          {off ? <Radio {...iconProps} /> : <StatusDot tone={status.tone} />}
          <span>{off ? 'Share' : status.word}</span>
        </span>
        <span className="share--phone">
          <span className="share--phone-label">Sharing</span>{' '}
          <span className="share--phone-value">
            {!off && <StatusDot tone={status.tone} />}
            {offline ? 'Off' : status.phoneWord}
          </span>
        </span>
      </button>
      {mounted && (
        // A popover, or on a phone a bottom sheet that dims the page behind it.
        <Sheet
          id="share-popover"
          labelledBy={HEADING_ID}
          className="share-popover"
          leaving={leaving}
          onDismiss={() => close(false)}
          sheetRef={dialogRef}
        >
          <button
            type="button"
            className="share-popover--close"
            onClick={() => close(true)}
            aria-label="Close sharing"
            title="Close sharing"
          >
            <X {...iconProps} />
          </button>
          {offline && <OfflineNote />}
          {!offline && !sharedId && <StartSharing starting={starting} onStart={start} />}
          {sharedId && (
            <SharedBattlePanel
              battleId={sharedId}
              tone={status.tone}
              link={battleKey ? shareLink(window.location.href, sharedId, battleKey) : null}
              justStarted={justStarted}
              problem={sharingNotice(sharing, notice)?.text}
              suspended={sharing === 'suspended'}
              resuming={resuming}
              onCopied={() => setAnnouncement('Link copied')}
              onSuspend={battleManager.suspendSharing}
              onResume={() => runResume(battleManager.resumeSharing)}
              onStop={() => setConfirmingStop(true)}
            />
          )}
        </Sheet>
      )}
      <span className="aria-announcements" role="status" aria-live="polite">
        {announcement}
      </span>
      <AlertDialog
        show={confirmingStop}
        message={
          <>
            Are you sure you want to stop sharing the battle?
            <br />
            Its link will stop working for good. Sharing again gives a new link.
          </>
        }
        onYes={() => {
          setConfirmingStop(false);
          battleManager.stopSharing();
        }}
        onNo={() => setConfirmingStop(false)}
      />
    </div>
  );
}
