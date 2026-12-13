// The toolbar's Share button and its popover (a bottom sheet on a phone): the
// one place the Dungeon Master starts, suspends, resumes and stops sharing.

import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CircleStop,
  LoaderCircle,
  Pause,
  Play,
  Radio,
  TriangleExclamationPoint,
  X,
} from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import type { StatusTone } from '../../../display/statusTone';
import BattleManagerContext from '../../app/BattleManagerContext';
import AlertDialog from '../../widgets/AlertDialog';
import Sheet from '../../widgets/Sheet';
import ExternalLink from '../ExternalLink';
import CopyLink from './CopyLink';
import { displayBattleId } from '../../../sharing/battleId';
import { shareLink } from '../../../sharing/shareLink';
import type { BattleKeyText } from '../../../sharing/battleKey';
import { SUSPENDED_MESSAGE, sharingNotice, sharingStatus } from '../../../sharing/sharingStatus';
import type { SharingNotice } from '../../../sharing/useDungeonMasterSharing';
import type { SharingState } from '../../../domain/types';
import usePending from './usePending';
import usePresence from './usePresence';
import { ControlShareSlot } from '../../../prototype-control/PrototypeControl';

const POPOVER_EXIT = 150;

export const OFFLINE_NAME = 'Share: Sharing Off in the Offline Download';

export type SharePanel = {
  open: boolean;
  /** Sharing has just started: the popover says so, and shows the link. */
  justStarted: boolean;
  onOpen: () => void;
  onClose: () => void;
  onStarted: () => void;
};

type ShareControlProps = SharePanel & {
  sharing: SharingState;
  notice: SharingNotice;
  battleId?: string;
  /** The Battle Key for the share link, once it has been derived. */
  battleKey?: BattleKeyText | null;
};

function StatusDot({ tone }: { tone: StatusTone }) {
  if (tone === 'problem') return <TriangleExclamationPoint {...iconProps} size={16} />;
  if (tone === 'waiting') return <Pause {...iconProps} size={16} />;
  if (tone === 'idle') return <Radio {...iconProps} />;
  return <span className={`share-dot share-dot__${tone}`} aria-hidden="true" />;
}

function Spinner() {
  return <LoaderCircle {...iconProps} size={18} className="share-spinner" />;
}

function OfflineNote() {
  const { host } = new URL(__HOSTED_URL__);
  return (
    <>
      <h2 className="share-popover--heading" id="share-popover-heading">
        Share with Players
      </h2>
      <p className="share-popover--text">
        The Offline Download can&apos;t share a Battle. To let Players follow along, run it at{' '}
        <ExternalLink url={__HOSTED_URL__}>{host}</ExternalLink>.
      </p>
    </>
  );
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
  const battleManager = useContext(BattleManagerContext)!;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [confirmingStop, setConfirmingStop] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [starting, runStart] = usePending();
  const [retrying, runRetry] = usePending();
  const shown = open || justStarted;
  const [mounted, leaving] = usePresence(shown, POPOVER_EXIT);

  const offline = __OFFLINE__;
  const status = sharingStatus(sharing, notice);
  const problem = sharingNotice(sharing, notice);
  const name = offline ? OFFLINE_NAME : status.name;
  const off = offline || sharing === 'notShared';
  const shared = !offline && sharing !== 'notShared' && !!battleId;
  const link = shared && battleKey ? shareLink(window.location.href, battleId, battleKey) : null;

  // The state is announced politely as it changes, the first render aside.
  const lastName = useRef(name);
  useEffect(() => {
    if (lastName.current !== name) setAnnouncement(name);
    lastName.current = name;
  }, [name]);

  const close = (returnFocus: boolean) => {
    onClose();
    if (returnFocus) buttonRef.current?.focus();
  };

  // Escape or a click outside closes it. The stop confirmation is inside.
  useEffect(() => {
    if (!shown) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) close(true);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) close(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  });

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
  const resume = () => runRetry(() => battleManager.resumeSharing());

  const toggle = () => (shown ? close(false) : onOpen());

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
        onClick={toggle}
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
        <>
          {/* A popover, or on a phone a bottom sheet that dims the page behind it. */}
          <Sheet
            id="share-popover"
            labelledBy="share-popover-heading"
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
            {!offline && !shared && (
              <>
                <h2 className="share-popover--heading" id="share-popover-heading">
                  Share with Players
                </h2>
                <p className="share-popover--text">
                  Players follow this battle, read-only, on their own phones. Hidden Creatures stay
                  hidden.
                </p>
                <div className="share-popover--actions">
                  <button
                    type="button"
                    className="share-button share-button__outline"
                    onClick={start}
                    aria-busy={starting}
                  >
                    {starting ? <Spinner /> : <Radio {...iconProps} size={18} />}
                    {starting ? 'Starting…' : 'Start sharing'}
                  </button>
                </div>
              </>
            )}
            {shared && (
              <>
                <h2 className="share-popover--heading share-popover--heading__session">
                  <StatusDot tone={status.tone} />
                  <span id="share-popover-heading">Player Session {displayBattleId(battleId)}</span>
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
                    <CopyLink
                      url={link.href}
                      onCopied={() => setAnnouncement('Link copied')}
                      focusTarget
                    />
                  </div>
                )}
                {problem && (
                  <p className="share-popover--notice">
                    <TriangleExclamationPoint {...iconProps} size={18} />
                    {problem.text}
                  </p>
                )}
                {sharing === 'suspended' && !problem && (
                  <p className="share-popover--notice share-popover--notice__quiet">
                    <Pause {...iconProps} size={18} />
                    {SUSPENDED_MESSAGE}
                  </p>
                )}
                <div className="share-popover--actions">
                  {sharing === 'suspended' ? (
                    <button
                      type="button"
                      className="share-button"
                      onClick={resume}
                      aria-busy={retrying}
                    >
                      {retrying ? <Spinner /> : <Play {...iconProps} size={18} />}
                      {retrying ? 'Resuming…' : 'Resume'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="share-button"
                      onClick={() => battleManager.suspendSharing()}
                    >
                      <Pause {...iconProps} size={18} />
                      Suspend
                    </button>
                  )}
                  <button
                    type="button"
                    className="share-button share-button__danger"
                    onClick={() => setConfirmingStop(true)}
                  >
                    <CircleStop {...iconProps} size={18} />
                    Stop sharing
                  </button>
                </div>
              </>
            )}
            <ControlShareSlot />
          </Sheet>
        </>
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
