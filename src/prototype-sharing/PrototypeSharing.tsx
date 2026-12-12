// PROTOTYPE (throwaway, branch prototype/sharing-controls). Never merged.
//
// Question (wayfinder ticket #64): where do Start Sharing, Suspend/Resume and
// Stop Sharing live once they leave the battle menu, how does their state show
// at a glance, how does the share link stay prominent when sharing starts but
// out of the way during a round, how do sharing notices show, and what does the
// Offline Download show instead?
//
// Four placements on the real battle screen, in the Tome theme, switchable with
// ?variant=a|b|c|d from the floating bar:
//   A  Toolbar button + popover
//   B  Sharing strip under the toolbar
//   C  Player Session card under the title
//   D  Floating corner dock
//
// Sharing is a STUB: nothing connects to the relay. The floating bar sets the
// sharing state, a notice, and hosted vs Offline Download.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { formatBattleId } from '../sharing/battleId';
import {
  MOVED_MESSAGE,
  REFUSED_MESSAGE,
  TOO_BIG_MESSAGE,
  UNREACHABLE_MESSAGE,
} from '../components/page/Title';
import { isPrototypeActive } from '../prototype-theme/PrototypeTheme';
import './sharing.css';

/* ---------- variants ---------- */

const VARIANTS = ['a', 'b', 'c', 'd'] as const;
type Variant = (typeof VARIANTS)[number];
const NAMES: Record<Variant, string> = {
  a: 'Toolbar button + popover',
  b: 'Sharing strip',
  c: 'Title card',
  d: 'Corner dock',
};
type Slot = 'toolbar' | 'belowToolbar' | 'title' | 'float';
const SLOT: Record<Variant, Slot> = { a: 'toolbar', b: 'belowToolbar', c: 'title', d: 'float' };

/* ---------- stub sharing store ---------- */

type Sharing = 'notShared' | 'sharing' | 'suspended';
type Notice = null | 'moved' | 'tooBig' | 'unreachable' | 'refused';
type Stub = {
  sharing: Sharing;
  notice: Notice;
  offline: boolean;
  /** Set by Start Sharing; cleared on the next turn or when dismissed. */
  justStarted: boolean;
  copied: boolean;
  /** "Round:Turn", reported by the app so variants can react to the turn. */
  turn: string;
  round: number;
};

let stub: Stub = {
  sharing: 'notShared',
  notice: null,
  offline: false,
  justStarted: false,
  copied: false,
  turn: '',
  round: 0,
};
const listeners = new Set<() => void>();
const set = (patch: Partial<Stub>) => {
  stub = { ...stub, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const useStub = () => useSyncExternalStore(subscribe, () => stub);

const readVariant = (): Variant => {
  const v = new URLSearchParams(window.location.search).get('variant');
  return (VARIANTS as readonly string[]).includes(v ?? '') ? (v as Variant) : 'a';
};
let variant = readVariant();
const useVariant = () => useSyncExternalStore(subscribe, () => variant);
const setVariant = (v: Variant) => {
  variant = v;
  const url = new URL(window.location.href);
  url.searchParams.set('variant', v);
  window.history.replaceState(null, '', url);
  listeners.forEach((l) => l());
};

const BATTLE_ID = 'K7Q2M9XR4T1B';
const battleCode = formatBattleId(BATTLE_ID);
const shareUrl = (() => {
  const url = new URL(window.location.origin);
  url.searchParams.set('battle', battleCode);
  return url.toString();
})();
const HOSTED = 'https://dnd-battle-tracker.example';
const hostedHost = new URL(HOSTED).host;

const actions = {
  start: () => set({ sharing: 'sharing', notice: null, justStarted: true }),
  suspend: () => set({ sharing: 'suspended', notice: null }),
  resume: () => set({ sharing: 'sharing', notice: null }),
  stop: () => {
    // The real app confirms through the menu's confirm step.
    if (
      window.confirm(
        'Are you sure you want to stop sharing the battle?\nIts link will stop working for good. Sharing again gives a new link.',
      )
    ) {
      set({ sharing: 'notShared', notice: null, justStarted: false });
    }
  },
  dismiss: () => set({ justStarted: false }),
  copy: async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      /* prototype */
    }
    set({ copied: true });
    window.setTimeout(() => set({ copied: false }), 2000);
  },
};

/** Called by the app with the current round and turn. */
export function reportTurn(round: number, activeCreatureName: string) {
  const turn = `${round}:${activeCreatureName}`;
  if (turn === stub.turn) return;
  const first = stub.turn === '';
  set({ turn, round, justStarted: first ? stub.justStarted : false });
}

/* ---------- notices ---------- */

type NoticeInfo = { text: string; action?: { label: string; onClick: () => void } };

function noticeInfo(s: Stub): NoticeInfo | null {
  if (s.notice === 'moved')
    return { text: MOVED_MESSAGE, action: { label: 'Resume here', onClick: actions.resume } };
  if (s.notice === 'refused')
    return {
      text: REFUSED_MESSAGE,
      action: { label: 'Try again', onClick: actions.resume },
    };
  if (s.notice === 'tooBig') return { text: TOO_BIG_MESSAGE };
  if (s.notice === 'unreachable') return { text: UNREACHABLE_MESSAGE };
  return null;
}

/** One-line status for the at-a-glance places. */
function statusWord(s: Stub): { word: string; tone: 'live' | 'paused' | 'warn' | 'off' } {
  if (s.notice === 'moved') return { word: 'In another tab', tone: 'warn' };
  if (s.notice) return { word: 'Not reaching Players', tone: 'warn' };
  if (s.sharing === 'sharing') return { word: 'Live', tone: 'live' };
  if (s.sharing === 'suspended') return { word: 'Suspended', tone: 'paused' };
  return { word: 'Not shared', tone: 'off' };
}

/* ---------- icons (Lucide shapes, currentColor) ---------- */

const svg = (size = 18) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
});
const I = {
  radio: (s?: number) => (
    <svg {...svg(s)}>
      <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5M19.1 4.9C23 8.8 23 15.1 19.1 19" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  ),
  copy: (s?: number) => (
    <svg {...svg(s)}>
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  ),
  check: (s?: number) => (
    <svg {...svg(s)}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  ),
  pause: (s?: number) => (
    <svg {...svg(s)}>
      <rect x="14" y="4" width="4" height="16" rx="1" />
      <rect x="6" y="4" width="4" height="16" rx="1" />
    </svg>
  ),
  play: (s?: number) => (
    <svg {...svg(s)}>
      <path d="M6 3l14 9-14 9z" />
    </svg>
  ),
  stop: (s?: number) => (
    <svg {...svg(s)}>
      <rect x="5" y="5" width="14" height="14" rx="2" />
    </svg>
  ),
  alert: (s?: number) => (
    <svg {...svg(s)}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  ),
  external: (s?: number) => (
    <svg {...svg(s)}>
      <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  ),
  more: (s?: number) => (
    <svg {...svg(s)}>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </svg>
  ),
  x: (s?: number) => (
    <svg {...svg(s)}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  ),
  chevron: (s?: number) => (
    <svg {...svg(s)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
};

/* ---------- small shared widgets ---------- */

function Dot({ tone }: { tone: ReturnType<typeof statusWord>['tone'] }) {
  if (tone === 'warn') return <span className="ps-dot ps-dot__warn">{I.alert(14)}</span>;
  if (tone === 'paused') return <span className="ps-dot ps-dot__paused">{I.pause(12)}</span>;
  return <span className={`ps-dot ps-dot__${tone}`} aria-hidden />;
}

function CopyButton({ compact = false }: { compact?: boolean }) {
  const { copied } = useStub();
  return (
    <button
      type="button"
      className="ps-btn ps-btn__outline"
      onClick={actions.copy}
      aria-label={compact ? (copied ? 'Link copied' : 'Copy Player link') : undefined}
      title={compact ? 'Copy Player link' : undefined}
    >
      {copied ? I.check() : I.copy()}
      {!compact && <span>{copied ? 'Link copied' : 'Copy link'}</span>}
    </button>
  );
}

function LinkField() {
  return (
    <div className="ps-link">
      <a href={shareUrl} target="_blank" rel="noreferrer" className="ps-link--url">
        {shareUrl.replace(/^https?:\/\//, '')}
      </a>
      <CopyButton />
    </div>
  );
}

function SuspendResume({ iconOnly = false }: { iconOnly?: boolean }) {
  const s = useStub();
  const suspended = s.sharing === 'suspended';
  const label = suspended ? 'Resume sharing' : 'Suspend sharing';
  return (
    <button
      type="button"
      className="ps-btn"
      onClick={suspended ? actions.resume : actions.suspend}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
    >
      {suspended ? I.play() : I.pause()}
      {!iconOnly && <span>{suspended ? 'Resume' : 'Suspend'}</span>}
    </button>
  );
}

function StopButton({ iconOnly = false }: { iconOnly?: boolean }) {
  return (
    <button
      type="button"
      className="ps-btn ps-btn__danger"
      onClick={actions.stop}
      aria-label={iconOnly ? 'Stop sharing' : undefined}
      title={iconOnly ? 'Stop sharing' : undefined}
    >
      {I.stop()}
      {!iconOnly && <span>Stop sharing</span>}
    </button>
  );
}

function NoticeBlock({ className = '' }: { className?: string }) {
  const s = useStub();
  const info = noticeInfo(s);
  const suspended = s.sharing === 'suspended' && !s.notice;
  return (
    <div role="status" className={`ps-notice-wrap ${className}`}>
      {info && (
        <div className="ps-notice">
          {I.alert()}
          <span>{info.text}</span>
          {info.action && (
            <button type="button" className="ps-btn ps-btn__outline" onClick={info.action.onClick}>
              {info.action.label}
            </button>
          )}
        </div>
      )}
      {suspended && (
        <div className="ps-notice ps-notice__quiet">
          {I.pause()}
          <span>Sharing is Suspended: Players keep the last view they saw.</span>
        </div>
      )}
    </div>
  );
}

function OfflineNote() {
  return (
    <p className="ps-offline">
      The Offline Download can’t share a Battle. To let Players follow along, run it at{' '}
      <a href={HOSTED} target="_blank" rel="noreferrer">
        {hostedHost} {I.external(14)}
      </a>
    </p>
  );
}

/** Closes a disclosure on Escape or a click outside. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open, close]);
  return ref;
}

/* ---------- A: toolbar button + popover ---------- */

function VariantA() {
  const s = useStub();
  const [open, setOpen] = useState(false);
  const shown = open || s.justStarted;
  const close = () => {
    setOpen(false);
    actions.dismiss();
  };
  const ref = useDismiss(shown, close);
  const st = statusWord(s);
  const off = s.offline || s.sharing === 'notShared';
  const label = off ? 'Share' : st.word;
  // On a phone the button reads like the other toolbar stats: "Sharing" over a
  // short status word.
  const phoneWord = off ? 'Off' : st.tone === 'warn' ? 'Problem' : st.word;
  const info = noticeInfo(s);

  return (
    <div className="psa" ref={ref}>
      <button
        type="button"
        className={`psa--button psa--button__${s.offline ? 'off' : st.tone}`}
        aria-expanded={shown}
        aria-haspopup="dialog"
        onClick={() => (shown ? close() : setOpen(true))}
        aria-label={off ? 'Share' : `Sharing: ${st.word}`}
      >
        <span className="psa--desk">
          {off ? I.radio() : <Dot tone={st.tone} />}
          <span>{label}</span>
        </span>
        <span className="psa--phone" aria-hidden>
          <span className="psa--phone-label">Sharing</span>
          <span className="psa--phone-value">
            {off ? I.radio(14) : <Dot tone={st.tone} />}
            {phoneWord}
          </span>
        </span>
      </button>
      {!shown && info && (
        <div role="status" className="psa--noticebar-wrap psa--noticebar">
          {I.alert(16)}
          <button type="button" className="psa--noticebar-text" onClick={() => setOpen(true)}>
            {info.text}
          </button>
          {info.action && (
            <button
              type="button"
              className="psa--noticebar-more"
              onClick={info.action.onClick}
            >
              {info.action.label}
            </button>
          )}
        </div>
      )}
      {shown && <div className="psa--backdrop" onClick={close} aria-hidden />}
      {shown && (
        <div className="psa--pop" role="dialog" aria-label="Sharing">
          <button
            type="button"
            className="ps-btn psa--close"
            onClick={close}
            aria-label="Close sharing"
          >
            {I.x()}
          </button>
          {s.offline ? (
            <OfflineNote />
          ) : s.sharing === 'notShared' ? (
            <>
              <h3 className="ps-h">Share with Players</h3>
              <p className="ps-muted">
                Players follow this battle, read-only, on their own phones.
              </p>
              <button type="button" className="ps-btn ps-btn__outline" onClick={actions.start}>
                {I.radio()}
                <span>Start sharing</span>
              </button>
            </>
          ) : (
            <>
              <div className="psa--head">
                <Dot tone={st.tone} />
                <h3 className="ps-h">Player Session {battleCode}</h3>
              </div>
              {s.justStarted && (
                <p className="ps-muted">Sharing started. Send Players this link.</p>
              )}
              <LinkField />
              <NoticeBlock />
              <div className="ps-row">
                <SuspendResume />
                <StopButton />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- B: sharing strip under the toolbar ---------- */

function VariantB() {
  const s = useStub();
  const st = statusWord(s);
  const roomy = s.justStarted || s.round === 0;

  if (s.offline) {
    return (
      <div className="psb psb__off">
        {I.radio(16)}
        <span>
          Sharing is available at{' '}
          <a href={HOSTED} target="_blank" rel="noreferrer">
            {hostedHost}
          </a>
        </span>
      </div>
    );
  }

  if (s.sharing === 'notShared') {
    return (
      <div className="psb psb__off">
        <span className="ps-muted">Players can’t see this battle.</span>
        <button type="button" className="ps-btn ps-btn__small" onClick={actions.start}>
          {I.radio(16)}
          <span>Start sharing</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Sharing"
      className={`psb psb__${st.tone} ${roomy ? 'psb__roomy' : ''}`}
    >
      <div className="psb--status">
        <Dot tone={st.tone} />
        <strong>{st.word}</strong>
      </div>
      {roomy ? (
        <div className="psb--hero">
          <span className="ps-muted">Players open this link on their phones:</span>
          <LinkField />
        </div>
      ) : (
        <div className="psb--compact">
          <a href={shareUrl} target="_blank" rel="noreferrer" className="psb--code">
            {battleCode}
          </a>
          <CopyButton compact />
        </div>
      )}
      <div className="psb--controls">
        <SuspendResume iconOnly={!roomy} />
        <StopButton iconOnly={!roomy} />
        {s.justStarted && s.round > 0 && (
          <button type="button" className="ps-btn" onClick={actions.dismiss} aria-label="Shrink">
            {I.chevron()}
          </button>
        )}
      </div>
      <NoticeBlock className="psb--notice" />
    </section>
  );
}

/* ---------- C: Player Session card under the title ---------- */

function VariantC() {
  const s = useStub();
  const st = statusWord(s);
  const [menu, setMenu] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const ref = useDismiss(menu, () => setMenu(false));
  const big = expanded || s.justStarted || s.round === 0;

  if (s.offline) {
    return (
      <div className="psc">
        <span className="psc--chip psc--chip__quiet">
          {I.radio(16)} Sharing is available at{' '}
          <a href={HOSTED} target="_blank" rel="noreferrer">
            {hostedHost}
          </a>
        </span>
      </div>
    );
  }

  if (s.sharing === 'notShared') {
    return (
      <div className="psc">
        <button type="button" className="ps-btn ps-btn__outline" onClick={actions.start}>
          {I.radio()}
          <span>Share with Players</span>
        </button>
      </div>
    );
  }

  if (big) {
    return (
      <div className="psc">
        <section className="psc--card" aria-label="Player Session">
          <div className="psc--label">
            <Dot tone={st.tone} /> Player Session · {st.word}
          </div>
          <div className="psc--code">{battleCode}</div>
          <LinkField />
          <NoticeBlock />
          <div className="ps-row ps-row__center">
            <SuspendResume />
            <StopButton />
            {s.round > 0 && (
              <button
                type="button"
                className="ps-btn"
                onClick={() => {
                  setExpanded(false);
                  actions.dismiss();
                }}
              >
                {I.check()}
                <span>Done</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="psc" ref={ref}>
      <div className={`psc--chip psc--chip__${st.tone}`}>
        <Dot tone={st.tone} />
        <button type="button" className="psc--chip-code" onClick={() => setExpanded(true)}>
          Player Session {battleCode}
        </button>
        <CopyButton compact />
        <button
          type="button"
          className="ps-btn"
          aria-label="Sharing options"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {I.more()}
        </button>
        {menu && (
          <div className="psc--menu" role="menu">
            <SuspendResume />
            <StopButton />
          </div>
        )}
      </div>
      <NoticeBlock />
    </div>
  );
}

/* ---------- D: floating corner dock ---------- */

function VariantD() {
  const s = useStub();
  const st = statusWord(s);
  const [open, setOpen] = useState(false);
  const shown = open || s.justStarted;
  const close = () => {
    setOpen(false);
    actions.dismiss();
  };
  const ref = useDismiss(shown, close);
  const info = noticeInfo(s);

  return (
    <div className="psd" ref={ref}>
      {shown && (
        <div className="psd--panel" role="dialog" aria-label="Sharing">
          <button type="button" className="ps-btn psd--close" onClick={close} aria-label="Close">
            {I.x()}
          </button>
          {s.offline ? (
            <OfflineNote />
          ) : s.sharing === 'notShared' ? (
            <>
              <h3 className="ps-h">Share with Players</h3>
              <p className="ps-muted">Players follow along, read-only, on their phones.</p>
              <button type="button" className="ps-btn ps-btn__outline" onClick={actions.start}>
                {I.radio()}
                <span>Start sharing</span>
              </button>
            </>
          ) : (
            <>
              <h3 className="ps-h">Player Session {battleCode}</h3>
              <LinkField />
              <NoticeBlock />
              <div className="ps-row">
                <SuspendResume />
                <StopButton />
              </div>
            </>
          )}
        </div>
      )}
      {!shown && info && (
        <div className="psd--toast" role="status">
          {I.alert()}
          <span>{info.text}</span>
          {info.action && (
            <button type="button" className="ps-btn ps-btn__outline" onClick={info.action.onClick}>
              {info.action.label}
            </button>
          )}
        </div>
      )}
      <div className={`psd--pill psd--pill__${s.offline ? 'off' : st.tone}`}>
        <button
          type="button"
          className="psd--main"
          aria-expanded={shown}
          onClick={() => (shown ? close() : setOpen(true))}
        >
          {st.tone === 'off' || s.offline ? I.radio() : <Dot tone={st.tone} />}
          <span>
            {s.offline || s.sharing === 'notShared' ? 'Share' : `${st.word} · ${battleCode}`}
          </span>
        </button>
        {!s.offline && s.sharing !== 'notShared' && <CopyButton compact />}
      </div>
    </div>
  );
}

const COMPONENTS: Record<Variant, () => ReactNode> = {
  a: VariantA,
  b: VariantB,
  c: VariantC,
  d: VariantD,
};

/** A spot in the app where one placement mounts. */
export function SharingSlot({ slot }: { slot: Slot }) {
  const v = useVariant();
  if (!isPrototypeActive() || SLOT[v] !== slot) return null;
  const Component = COMPONENTS[v];
  return <Component />;
}

/* ---------- floating switcher (not part of any design) ---------- */

export function PrototypeSwitcher() {
  const v = useVariant();
  const s = useStub();
  const step = (d: number) =>
    setVariant(VARIANTS[(VARIANTS.indexOf(v) + d + VARIANTS.length) % VARIANTS.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const widgets =
        'input, textarea, select, [contenteditable], [role=menu], [role=toolbar], [role=tablist], [role=listbox], [role=radiogroup], [role=dialog]';
      if (t.closest(widgets) && !t.closest('.proto-switcher')) return;
      if (t.closest('select')) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!isPrototypeActive()) return null;
  return (
    <div className="proto-switcher" role="toolbar" aria-label="Prototype switcher">
      <button type="button" onClick={() => step(-1)} aria-label="Previous placement">
        ←
      </button>
      <span className="proto-switcher--label">
        {v.toUpperCase()} · {NAMES[v]}
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next placement">
        →
      </button>
      <span className="proto-switcher--sep" />
      <select
        aria-label="Stub sharing state"
        value={s.offline ? 'offline' : s.sharing}
        onChange={(e) => {
          const val = e.target.value;
          if (val === 'offline') set({ offline: true, notice: null });
          else set({ offline: false, sharing: val as Sharing, notice: null, justStarted: false });
        }}
      >
        <option value="notShared">Not shared</option>
        <option value="sharing">Sharing</option>
        <option value="suspended">Suspended</option>
        <option value="offline">Offline Download</option>
      </select>
      <select
        aria-label="Stub notice"
        value={s.notice ?? ''}
        disabled={s.offline || s.sharing === 'notShared'}
        onChange={(e) => set({ notice: (e.target.value || null) as Notice })}
      >
        <option value="">No notice</option>
        <option value="moved">Moved to another tab</option>
        <option value="tooBig">Too big</option>
        <option value="unreachable">Unreachable</option>
        <option value="refused">Refused</option>
      </select>
    </div>
  );
}
