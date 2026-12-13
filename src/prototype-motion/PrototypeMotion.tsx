/* eslint-disable react-hooks/set-state-in-effect -- throwaway prototype */
// PROTOTYPE (throwaway, branch prototype/motion). Never merged.
//
// Question (wayfinder ticket "How does the redesign move and give feedback?"):
// one shared approach to motion and feedback for the Dungeon Master app and the
// Player Session. How confirmations such as "Link copied" show, what loading
// looks like, how the sharing popover / bottom sheet, the notice bar, the
// selection bar, the create row / sheet, the Player Session's Now / Up next line
// and the Active Creature banner appear and leave; durations and easing; and
// what prefers-reduced-motion turns off.
//
// One screen at /?motion (dev only, `npm run prototype:motion`): the Dungeon
// Master's battle screen (laptop or phone) beside a Player Session phone, both
// driven from the same in-memory stub battle. No relay, no storage. Everything
// is live: Next turn, Share (starts, opens its popover), Copy, Suspend / Resume,
// Stop Sharing, the card checkboxes (selection bar), − / + on the Active
// Creature's HP field, + Add Creature.
//
// Three motion systems, switchable with ?variant=a|b|c (the floating bar, or ← →):
//   A  Still: nothing travels. One 120ms fade for everything that appears or
//      leaves; confirmations change in place; loading is words, not spinners.
//   B  Spatial: things come from where they belong and leave the way they came.
//      Three durations (120 / 200 / 280ms), decelerate in, accelerate out and
//      faster. The rail marker travels, sheets rise, the notice bar opens its
//      height, confirmations change in place.
//   C  Lively: springs with a little overshoot, a breathing Live dot, a popping
//      banner, and toasts at the bottom for confirmations.
// The bar also toggles Laptop / Phone, Reduce motion (starts from the OS
// setting), Slow ×5 (to judge the curves), a relay problem, a Player reconnect,
// and the scheme. The panel bottom-left spells out each variant's rules and logs
// what animated on every event.
import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { Check, CircleAlert, Copy, Loader, Menu, Pause, Play, Plus, RotateCcw, Square, X } from 'lucide-react';
import tokensRaw from '../prototype-theme/tokens.css?raw';
import '../prototype-theme/switcher.css';
import './motion.css';

export function isPrototypeMotion() {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).has('motion');
}

const I = { size: 18, strokeWidth: 1.75, 'aria-hidden': true } as const;
const FONTS =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Source+Sans+3:wght@400;600;700&display=swap';

/* ---------- variants and their written rules ---------- */

const VARIANTS = ['a', 'b', 'c'] as const;
type Variant = (typeof VARIANTS)[number];
const VNAME: Record<Variant, string> = { a: 'Still', b: 'Spatial', c: 'Lively' };

type Ev = 'turn' | 'share' | 'popover' | 'copy' | 'suspend' | 'stop' | 'notice' | 'select' | 'create' | 'damage' | 'player';
const SPEC: Record<Variant, { rules: string[]; ev: Record<Ev, string> }> = {
  a: {
    rules: [
      'One duration: 120ms opacity fade (ease-out in, ease-in out). Nothing moves or scales.',
      'Confirmations change in place (Copy → ✓ Copied, 2s) and are announced by a live region.',
      'Loading is words ("Starting…", "Connecting…"), no spinner or skeleton.',
      'Reduced motion: nothing to turn off.',
    ],
    ev: {
      turn: 'banner fades in on the new card; light/shade swaps; rail marker jumps; scroll jumps; Now line swaps',
      share: 'button reads "Starting…", then "Live"; popover fades in',
      popover: 'fade 120ms (sheet on a phone: fade, scrim fade)',
      copy: 'Copy swaps to ✓ Copied in place for 2s',
      suspend: 'button reads Suspended; notice bar fades in; Player notice fades in, view greys',
      stop: 'popover fades out; button back to Share',
      notice: 'notice bar fades in / out',
      select: 'selection bar fades in / out',
      create: 'create row / sheet fades in; new card fades in',
      damage: 'HP bar jumps; status line fades in for 2.5s',
      player: 'Session pill reads "Connecting…"; view greys until live',
    },
  },
  b: {
    rules: [
      'Durations: fast 120ms (press, toggles, colour), base 200ms (popover, notice bar, selection bar, status lines), slow 280ms (sheets, the turn hand-off).',
      'Enter decelerates: cubic-bezier(.2,.8,.2,1). Exit accelerates and is quicker: 150ms cubic-bezier(.4,0,1,1).',
      'Things come from where they belong: popover grows from the Share button, sheets rise from the bottom, the notice bar opens its height and pushes content down, the selection bar drops from under the toolbar.',
      'Confirmations change in place (icon crossfade Copy → Check, "Copied" 2s) and are announced by a live region.',
      'Loading: spinner only after 300ms; skeleton rows on the Player Session.',
      'Reduced motion: no translate, scale, height or smooth scroll; every move becomes a 120ms fade; marker and bars jump; loops stop. Colour still crossfades.',
    ],
    ev: {
      turn: 'rail marker travels 280ms; banner slides off the rail 280ms; light/shade crossfades 280ms; smooth scroll; Now line ticks up 200ms',
      share: 'spinner after 300ms; popover grows from the button 200ms',
      popover: 'grows from the button 200ms / sheet rises 280ms over a fading scrim; leaves 150ms',
      copy: 'icon crossfades Copy → Check 120ms; "Copied" 2s',
      suspend: 'notice bar opens its height 200ms (content pushed down); Player notice too',
      stop: 'popover shrinks into the button 150ms',
      notice: 'opens / closes its height 200ms / 150ms',
      select: 'selection bar drops from under the toolbar 200ms; lifts away 150ms',
      create: 'row opens its height 200ms / sheet rises 280ms; new card grows in 280ms',
      damage: 'bar drains 200ms, the lost part lags 300ms behind; status line rises 200ms',
      player: 'skeleton shimmer (after 300ms) until live; content fades in',
    },
  },
  c: {
    rules: [
      'Durations: fast 160ms, base 320ms, slow 440ms. Enters and moves on a spring with slight overshoot; exits 200ms ease-in.',
      'The Live dot breathes; the banner pops; the Now line flips.',
      'Confirmations are toasts at the bottom (Link copied, Sharing suspended, Sharing stopped), 2.5s, announced by a live region.',
      'Loading: spinner straight away; pulsing skeleton on the Player Session.',
      'Reduced motion: as B, no movement, every move a 120ms fade, loops stop; toasts still show, faded.',
    ],
    ev: {
      turn: 'banner pops 440ms spring; marker springs; card lifts; Now line flips 320ms',
      share: 'spinner; popover springs out of the button; Live dot starts breathing',
      popover: 'springs from the button 320ms / sheet springs up 440ms; leaves 200ms',
      copy: 'toast "Link copied" rises 320ms, 2.5s',
      suspend: 'toast "Sharing suspended"; notice bar springs open',
      stop: 'popover leaves 200ms; toast "Sharing stopped"',
      notice: 'springs open 320ms; closes 200ms',
      select: 'selection bar springs down 320ms',
      create: 'row springs open / sheet springs up; new card pops in',
      damage: 'bar springs 440ms with a lag; status line pops',
      player: 'pulsing skeleton until live; cards pop in',
    },
  },
};

/* ---------- stub battle ---------- */

type C = { id: string; name: string; alias?: string; init: number; hp: number; max: number; conds: string[] };
const SEED: C[] = [
  { id: 'aelar', name: 'Aelar', init: 18, hp: 31, max: 31, conds: [] },
  { id: 'g1', name: 'Goblin #1', init: 15, hp: 7, max: 7, conds: [] },
  { id: 'g2', name: 'Goblin #2', init: 15, hp: 7, max: 7, conds: ['Prone'] },
  { id: 'ghost', name: 'Banshee', alias: 'Mysterious glowing shape', init: 14, hp: 58, max: 58, conds: [] },
  { id: 'mage', name: 'Mage', init: 13, hp: 40, max: 40, conds: ['Frightened'] },
  { id: 'wolf', name: 'Wolf', init: 6, hp: 11, max: 11, conds: ['Grappled'] },
];
const sortC = (cs: C[]) => [...cs].sort((a, b) => b.init - a.init);
type Battle = { round: number; activeId: string; creatures: C[] };

function healthWord(c: C) {
  if (c.hp === 0) return 'Down';
  if (c.hp < c.max / 4) return 'Badly injured';
  if (c.hp < c.max / 2) return 'Injured';
  if (c.hp < c.max) return 'Damaged';
  return 'Fine';
}

type Share = 'off' | 'starting' | 'live' | 'suspended';
type Device = 'laptop' | 'phone';
const SCHEMES = ['system', 'light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];

/* ---------- presence: keep an element mounted while it animates out ---------- */

function Presence({
  show,
  className,
  children,
  ...rest
}: { show: boolean; className: string; children?: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  const [mounted, setMounted] = useState(show);
  const [closing, setClosing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (show) {
      setMounted(true);
      setClosing(false);
    } else setClosing(true);
  }, [show]);
  useLayoutEffect(() => {
    if (!closing) return;
    const el = ref.current;
    if (!el || getComputedStyle(el).animationName === 'none') {
      setMounted(false);
      setClosing(false);
    }
  }, [closing]);
  if (!mounted) return null;
  return (
    <div
      ref={ref}
      className={className}
      data-state={closing ? 'closed' : 'open'}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && closing) {
          setMounted(false);
          setClosing(false);
        }
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

/* ---------- the root ---------- */

const tome = tokensRaw.match(/:root\[data-proto-theme='b'\]\s*\{[\s\S]*?\n\}/)![0].replace(/^:root\[data-proto-theme='b'\]/, '.pm-root');

export default function PrototypeMotion() {
  const q = new URLSearchParams(window.location.search);
  const [variant, setVariant] = useState<Variant>(() =>
    (VARIANTS as readonly string[]).includes(q.get('variant') ?? '') ? (q.get('variant') as Variant) : 'b',
  );
  const [device, setDevice] = useState<Device>(q.get('device') === 'phone' ? 'phone' : 'laptop');
  const [reduce, setReduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [slow, setSlow] = useState(false);
  const [scheme, setScheme] = useState<Scheme>(() => {
    const s = localStorage.getItem('proto-scheme');
    return (SCHEMES as readonly string[]).includes(s ?? '') ? (s as Scheme) : 'system';
  });

  const [battle, setBattle] = useState<Battle>({ round: 2, activeId: 'g2', creatures: SEED });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [share, setShare] = useState<Share>('off');
  const [popOpen, setPopOpen] = useState(false);
  const [problem, setProblem] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{ k: number; text: string } | null>(null);
  const [toastShow, setToastShow] = useState(false);
  const [hpNote, setHpNote] = useState<{ k: number; id: string; text: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newId, setNewId] = useState<string | null>(null);
  const [playerConnecting, setPlayerConnecting] = useState(false);
  const [playerHasData, setPlayerHasData] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [log, setLog] = useState<string[]>([]);

  const k = slow ? 5 : 1;
  const timers = useRef<Record<string, number>>({});
  const later = (name: string, fn: () => void, ms: number) => {
    window.clearTimeout(timers.current[name]);
    timers.current[name] = window.setTimeout(fn, ms * k);
  };
  const ev = (e: Ev, extra = '') => {
    const t = new Date().toLocaleTimeString([], { hour12: false });
    setLog((l) => [`${t}  ${e}${extra ? ` (${extra})` : ''}: ${reduce && variant !== 'a' ? '[reduced] fades only' : SPEC[variant].ev[e]}`, ...l].slice(0, 8));
  };
  const say = (text: string) => {
    setAnnounce('');
    requestAnimationFrame(() => setAnnounce(text));
  };
  const confirm = (text: string) => {
    say(text);
    if (variant === 'c') {
      setToast({ k: Date.now(), text });
      setToastShow(true);
      later('toast', () => setToastShow(false), 2500);
    }
  };

  /* actions */
  const sorted = sortC(battle.creatures);
  const nextTurn = () => {
    setBattle((b) => {
      const s = sortC(b.creatures);
      const i = s.findIndex((c) => c.id === b.activeId);
      const ni = (i + 1) % s.length;
      return { ...b, activeId: s[ni].id, round: ni === 0 ? b.round + 1 : b.round };
    });
    setPopOpen(false);
    ev('turn');
  };
  const startShare = () => {
    if (share !== 'off') {
      setPopOpen((o) => !o);
      ev('popover', popOpen ? 'close' : 'open');
      return;
    }
    setShare('starting');
    ev('share');
    later('share', () => {
      setShare('live');
      setPopOpen(true);
      say('Sharing started');
    }, 900);
  };
  const copy = () => {
    ev('copy');
    if (variant === 'c') confirm('Link copied');
    else {
      say('Link copied');
      setCopied(true);
      later('copied', () => setCopied(false), 2000);
    }
  };
  const suspend = () => {
    const to = share === 'suspended' ? 'live' : 'suspended';
    setShare(to);
    ev('suspend', to === 'suspended' ? 'suspend' : 'resume');
    confirm(to === 'suspended' ? 'Sharing suspended' : 'Sharing resumed');
  };
  const stop = () => {
    setShare('off');
    setPopOpen(false);
    ev('stop');
    confirm('Sharing stopped');
  };
  const toggleProblem = () => {
    setProblem((p) => !p);
    ev('notice', problem ? 'resolved' : 'problem');
  };
  const retry = () => {
    setRetrying(true);
    later('retry', () => {
      setRetrying(false);
      setProblem(false);
      ev('notice', 'resolved');
      say('Players can connect again');
    }, 1400);
  };
  const toggleSelect = (id: string) => {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
    ev('select');
  };
  const hit = (id: string, d: number) => {
    const c = battle.creatures.find((x) => x.id === id)!;
    const hp = Math.max(0, Math.min(c.max, c.hp + d));
    setBattle((b) => ({ ...b, creatures: b.creatures.map((x) => (x.id === id ? { ...x, hp } : x)) }));
    const text = `${d < 0 ? `${-d} damage` : `${d} healed`} · ${hp} / ${c.max}${hp === 0 ? ' · Down' : ''}`;
    setHpNote({ k: Date.now(), id, text });
    say(`${c.name}: ${text}`);
    later('hp', () => setHpNote(null), 2500);
    ev('damage');
  };
  const addCreature = () => {
    const id = `owl${Date.now()}`;
    setBattle((b) => ({ ...b, creatures: [...b.creatures, { id, name: 'Owlbear', init: 11, hp: 59, max: 59, conds: [] }] }));
    setNewId(id);
    setCreateOpen(false);
    later('new', () => setNewId(null), 1200);
    ev('create', 'add');
    say('Owlbear added');
  };
  const reconnect = () => {
    setPlayerConnecting(true);
    ev('player', 'reconnect');
    later('player', () => setPlayerConnecting(false), 1800);
  };

  /* Player Session status, derived */
  type PStatus = 'waiting' | 'connecting' | 'live' | 'paused' | 'unreachable';
  const pStatus: PStatus =
    share === 'off'
      ? 'waiting'
      : share === 'starting' || playerConnecting
        ? 'connecting'
        : problem
          ? 'unreachable'
          : share === 'suspended'
            ? 'paused'
            : 'live';
  useEffect(() => {
    if (pStatus === 'live') setPlayerHasData(true);
  }, [pStatus]);

  /* popover: Escape and click outside */
  useEffect(() => {
    if (!popOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPopOpen(false);
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.pm-pop, .pm-share, .pm-sheet')) setPopOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [popOpen]);

  /* fonts, tokens, URL */
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTS;
    document.head.append(link);
    const style = document.createElement('style');
    style.textContent = tome;
    document.head.append(style);
    document.title = 'PROTOTYPE · Motion and feedback';
    return () => {
      link.remove();
      style.remove();
    };
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('variant', variant);
    url.searchParams.set('device', device);
    window.history.replaceState(null, '', url);
  }, [variant, device]);
  useEffect(() => localStorage.setItem('proto-scheme', scheme), [scheme]);

  const moving = !reduce && variant !== 'a';
  const dm = {
    variant, device, battle, sorted, selected, share, popOpen, problem, retrying, copied, hpNote, createOpen, newId, moving,
    nextTurn, startShare, copy, suspend, stop, retry, toggleSelect, hit, setSelected, setCreateOpen, addCreature,
    onCreateToggle: (o: boolean) => {
      setCreateOpen(o);
      ev('create', o ? 'open' : 'close');
    },
  };

  return (
    <>
      <div
        className="pm-root"
        data-motion={variant}
        data-reduce={reduce}
        data-device={device}
        style={{ colorScheme: scheme === 'system' ? 'light dark' : scheme, ['--slow' as string]: k }}
      >
        <div className="pm-stages">
          <figure className={`pm-frame pm-frame--${device}`}>
            <figcaption>Dungeon Master · {device === 'laptop' ? 'laptop' : 'phone'}</figcaption>
            <div className="pm-screen">
              <DungeonMaster {...dm} />
              <Presence show={toastShow} className="pm-toast" key={toast?.k}>
                <Check {...I} /> {toast?.text}
              </Presence>
            </div>
          </figure>
          <figure className="pm-frame pm-frame--phone">
            <figcaption>Player Session · phone</figcaption>
            <div className="pm-screen">
              <PlayerSession battle={battle} sorted={sorted} status={pStatus} hasData={playerHasData} variant={variant} />
            </div>
          </figure>
        </div>
        <div className="pm-sr" role="status" aria-live="polite">
          {announce}
        </div>
      </div>
      <details className="pm-state" open>
        <summary>
          {variant.toUpperCase()} · {VNAME[variant]} rules {reduce ? '· reduced motion' : ''} {slow ? '· slow ×5' : ''}
        </summary>
        <ul>
          {SPEC[variant].rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <pre>
          {[
            `share ${share} · popover ${popOpen ? 'open' : 'shut'} · problem ${problem} · player ${pStatus}`,
            `round ${battle.round} · active ${battle.creatures.find((c) => c.id === battle.activeId)?.name} · selected ${selected.size}`,
            '',
            ...(log.length ? log : ['(events show here)']),
          ].join('\n')}
        </pre>
      </details>
      <Switcher
        variant={variant}
        setVariant={setVariant}
        device={device}
        setDevice={setDevice}
        reduce={reduce}
        setReduce={setReduce}
        slow={slow}
        setSlow={setSlow}
        problem={problem}
        toggleProblem={toggleProblem}
        reconnect={reconnect}
        scheme={scheme}
        setScheme={setScheme}
      />
    </>
  );
}

/* ---------- Dungeon Master ---------- */

type DMProps = {
  variant: Variant;
  device: Device;
  battle: Battle;
  sorted: C[];
  selected: Set<string>;
  share: Share;
  popOpen: boolean;
  problem: boolean;
  retrying: boolean;
  copied: boolean;
  hpNote: { k: number; id: string; text: string } | null;
  createOpen: boolean;
  newId: string | null;
  moving: boolean;
  nextTurn: () => void;
  startShare: () => void;
  copy: () => void;
  suspend: () => void;
  stop: () => void;
  retry: () => void;
  toggleSelect: (id: string) => void;
  hit: (id: string, d: number) => void;
  setSelected: (s: Set<string>) => void;
  addCreature: () => void;
  onCreateToggle: (o: boolean) => void;
};

function Spinner({ label }: { label: string }) {
  return (
    <span className="pm-spin" aria-hidden="true">
      <Loader size={16} strokeWidth={2} />
      <span className="pm-spin-word">{label}</span>
    </span>
  );
}

function ShareButton({ share, problem, onClick, open }: { share: Share; problem: boolean; onClick: () => void; open: boolean }) {
  return (
    <button type="button" className="pm-btn pm-share" data-share={problem && share !== 'off' ? 'problem' : share} aria-expanded={open} onClick={onClick}>
      {share === 'off' && <>Share</>}
      {share === 'starting' && <Spinner label="Starting…" />}
      {share === 'live' && !problem && (
        <>
          <span className="pm-live-dot" aria-hidden="true" /> Live
        </>
      )}
      {share === 'suspended' && !problem && (
        <>
          <Pause {...I} size={14} /> Suspended
        </>
      )}
      {problem && share !== 'off' && share !== 'starting' && (
        <>
          <CircleAlert {...I} size={16} /> Problem
        </>
      )}
    </button>
  );
}

function SharePanel(p: DMProps) {
  return (
    <>
      <p className="pm-pop-title">Players join with this link</p>
      <div className="pm-link">
        <code>battle.example/s/k3j9-ward</code>
        <button type="button" className="pm-btn pm-btn--copy" data-copied={p.copied} onClick={p.copy}>
          <span className="pm-swap">
            <Copy {...I} size={16} className="pm-swap-a" />
            <Check {...I} size={16} className="pm-swap-b" />
          </span>
          <span>{p.copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <div className="pm-pop-row">
        <button type="button" className="pm-btn" onClick={p.suspend}>
          {p.share === 'suspended' ? <Play {...I} size={16} /> : <Pause {...I} size={16} />}
          {p.share === 'suspended' ? 'Resume' : 'Suspend'}
        </button>
        <button type="button" className="pm-btn pm-btn--danger" onClick={p.stop}>
          <Square {...I} size={16} /> Stop Sharing
        </button>
      </div>
    </>
  );
}

function DungeonMaster(p: DMProps) {
  const { battle, sorted, device } = p;
  const listRef = useRef<HTMLOListElement>(null);
  const [markTop, setMarkTop] = useState<number | null>(null);
  const activeIdx = sorted.findIndex((c) => c.id === battle.activeId);

  useLayoutEffect(() => {
    const card = listRef.current?.querySelector<HTMLElement>(`[data-id="${battle.activeId}"]`);
    if (card) setMarkTop(card.offsetTop + 18);
  }, [battle.activeId, battle.creatures.length, p.selected.size, device, p.variant, p.hpNote]);
  useEffect(() => {
    // Scroll only the battle's own list, never the page around the frames.
    const card = listRef.current?.querySelector<HTMLElement>(`[data-id="${battle.activeId}"]`);
    const main = listRef.current?.closest<HTMLElement>('.pm-main');
    if (!card || !main) return;
    const c = card.getBoundingClientRect();
    const m = main.getBoundingClientRect();
    const delta = c.top < m.top + 8 ? c.top - m.top - 8 : c.bottom > m.bottom - 8 ? c.bottom - m.bottom + 8 : 0;
    if (delta) main.scrollBy({ top: delta, behavior: p.moving ? 'smooth' : 'auto' });
  }, [battle.activeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const notice = p.problem && p.share !== 'off' ? 'problem' : p.share === 'suspended' ? 'suspended' : null;
  const sheetOpen = device === 'phone' && p.popOpen;
  const createSheet = device === 'phone' && p.createOpen;

  return (
    <div className="pm-app">
      <header className="pm-toolbar">
        <button type="button" className="pm-icon" aria-label="Menu">
          <Menu {...I} />
        </button>
        <span className="pm-title">D&amp;D Battle Tracker</span>
        <span className="pm-stat">
          <small>Round</small> {battle.round}
        </span>
        <span className="pm-grow" />
        <div className="pm-share-wrap">
          <ShareButton share={p.share} problem={p.problem} onClick={p.startShare} open={p.popOpen} />
          {device === 'laptop' && (
            <Presence show={p.popOpen} className="pm-pop" role="dialog" aria-label="Sharing">
              <SharePanel {...p} />
            </Presence>
          )}
        </div>
        <button type="button" className="pm-btn pm-btn--primary" onClick={p.nextTurn}>
          Next turn <span aria-hidden="true">▸</span>
        </button>
      </header>

      <Presence show={notice != null} className="pm-notice" role="status">
        <div className="pm-notice-in">
          {notice === 'problem' ? (
            <>
              <CircleAlert {...I} size={16} />
              <span>Players can’t reach the battle right now.</span>
              <button type="button" className="pm-btn pm-btn--small" onClick={p.retry} disabled={p.retrying}>
                {p.retrying ? <Spinner label="Retrying…" /> : <><RotateCcw {...I} size={14} /> Retry</>}
              </button>
            </>
          ) : (
            <>
              <Pause {...I} size={16} />
              <span>Sharing is suspended. Players see a paused view.</span>
              <button type="button" className="pm-btn pm-btn--small" onClick={p.suspend}>
                <Play {...I} size={14} /> Resume
              </button>
            </>
          )}
        </div>
      </Presence>

      <Presence show={p.selected.size > 0} className="pm-selbar">
        <div className="pm-selbar-in">
          <strong>{p.selected.size} selected</strong>
          <button type="button" className="pm-btn pm-btn--small">Damage</button>
          <button type="button" className="pm-btn pm-btn--small">Conditions</button>
          <span className="pm-grow" />
          <button type="button" className="pm-icon" aria-label="Clear selection" onClick={() => p.setSelected(new Set())}>
            <X {...I} />
          </button>
        </div>
      </Presence>

      <main className="pm-main">
        <div className="pm-list-wrap">
          <div className="pm-rail" aria-hidden="true">
            {markTop != null && <span className="pm-mark" style={{ top: markTop }} />}
          </div>
          <ol className="pm-list" ref={listRef}>
            {sorted.map((c, i) => {
              const pos = i < activeIdx ? 'done' : i === activeIdx ? 'active' : i === (activeIdx + 1) % sorted.length ? 'next' : 'todo';
              const active = pos === 'active';
              return (
                <li
                  key={c.id}
                  data-id={c.id}
                  className="pm-card"
                  data-pos={pos}
                  data-down={c.hp === 0}
                  data-new={p.newId === c.id}
                  data-selected={p.selected.has(c.id)}
                >
                  <span className={`pm-dot pm-dot--${pos}`} aria-hidden="true" />
                  {active && (
                    <div className="pm-banner" key={`b-${battle.round}-${c.id}`}>
                      <span aria-hidden="true">▶</span> NOW <span className="pm-banner-sub">their turn</span>
                    </div>
                  )}
                  {pos === 'next' && <span className="pm-up">UP NEXT</span>}
                  <div className="pm-card-head">
                    <input type="checkbox" checked={p.selected.has(c.id)} onChange={() => p.toggleSelect(c.id)} aria-label={`Select ${c.name}`} />
                    <span className="pm-name">{c.name}</span>
                    <span className="pm-chip">AC 13</span>
                    <span className="pm-chip">Init {c.init}</span>
                  </div>
                  <HpBar c={c} />
                  {p.hpNote?.id === c.id && (
                    <Presence show className="pm-hpnote" key={p.hpNote.k}>
                      {p.hpNote.text}
                    </Presence>
                  )}
                  {c.conds.length > 0 && (
                    <div className="pm-conds">
                      {c.conds.map((x) => (
                        <span key={x} className="pm-cond">
                          {x}
                        </span>
                      ))}
                    </div>
                  )}
                  {active && (
                    <div className="pm-ctools">
                      <button type="button" className="pm-btn pm-btn--small" onClick={() => p.hit(c.id, -7)}>
                        − 7
                      </button>
                      <button type="button" className="pm-btn pm-btn--small" onClick={() => p.hit(c.id, 5)}>
                        + 5
                      </button>
                      <span className="pm-ctool">Conditions</span>
                      <span className="pm-ctool">Notes</span>
                      <span className="pm-ctool">More</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {device === 'laptop' ? (
          <>
            <Presence show={p.createOpen} className="pm-create">
              <CreateForm {...p} />
            </Presence>
            {!p.createOpen && (
              <button type="button" className="pm-add" onClick={() => p.onCreateToggle(true)}>
                <Plus {...I} /> Add Creature
              </button>
            )}
          </>
        ) : (
          <button type="button" className="pm-add" onClick={() => p.onCreateToggle(true)}>
            <Plus {...I} /> Add Creature
          </button>
        )}
      </main>

      <Presence show={sheetOpen || createSheet} className="pm-scrim" onClick={() => (sheetOpen ? p.startShare() : p.onCreateToggle(false))} />
      <Presence show={sheetOpen} className="pm-sheet" role="dialog" aria-label="Sharing">
        <span className="pm-grabber" aria-hidden="true" />
        <SharePanel {...p} />
      </Presence>
      <Presence show={createSheet} className="pm-sheet" role="dialog" aria-label="Add Creature">
        <span className="pm-grabber" aria-hidden="true" />
        <CreateForm {...p} />
      </Presence>
    </div>
  );
}

function CreateForm(p: DMProps) {
  return (
    <form
      className="pm-create-form"
      onSubmit={(e) => {
        e.preventDefault();
        p.addCreature();
      }}
    >
      <input aria-label="Name" defaultValue="Owlbear" />
      <input aria-label="Initiative" defaultValue="11" className="pm-num" />
      <input aria-label="HP" defaultValue="59" className="pm-num" />
      <button type="submit" className="pm-btn pm-btn--primary">
        Add
      </button>
      <button type="button" className="pm-icon" aria-label="Close" onClick={() => p.onCreateToggle(false)}>
        <X {...I} />
      </button>
    </form>
  );
}

function HpBar({ c }: { c: C }) {
  const pct = `${(c.hp / c.max) * 100}%`;
  return (
    <div className="pm-hp" role="meter" aria-valuemin={0} aria-valuemax={c.max} aria-valuenow={c.hp} aria-label="Hit points">
      <span className="pm-hp-lag" style={{ width: pct }} />
      <span className="pm-hp-fill" style={{ width: pct }} />
      <span className="pm-hp-text">
        {c.hp} / {c.max}
      </span>
    </div>
  );
}

/* ---------- Player Session ---------- */

function PlayerSession({
  battle,
  sorted,
  status,
  hasData,
  variant,
}: {
  battle: Battle;
  sorted: C[];
  status: 'waiting' | 'connecting' | 'live' | 'paused' | 'unreachable';
  hasData: boolean;
  variant: Variant;
}) {
  const ai = sorted.findIndex((c) => c.id === battle.activeId);
  const active = sorted[ai];
  const next = sorted[(ai + 1) % sorted.length];
  const name = (c: C) => c.alias ?? c.name;
  const pill = { waiting: 'Not shared', connecting: 'Connecting…', live: 'Live', paused: 'Paused', unreachable: 'Can’t reach' }[status];
  const notice =
    status === 'paused'
      ? 'The Dungeon Master has paused sharing.'
      : status === 'unreachable'
        ? 'Can’t reach the battle. Trying again…'
        : status === 'waiting' && hasData
          ? 'Sharing has ended.'
          : null;

  return (
    <div className="pm-app pm-player" data-status={status}>
      <header className="pm-toolbar">
        <button type="button" className="pm-icon" aria-label="Menu">
          <Menu {...I} />
        </button>
        <span className="pm-title">Battle</span>
        <span className="pm-stat">
          <small>Round</small> {hasData ? battle.round : '–'}
        </span>
        <span className="pm-grow" />
        <span className="pm-pill" data-status={status}>
          {status === 'live' && <span className="pm-live-dot" aria-hidden="true" />}
          {status === 'connecting' && variant !== 'a' ? <Spinner label={pill} /> : pill}
        </span>
      </header>
      <Presence show={notice != null} className="pm-notice" role="status">
        <div className="pm-notice-in">
          <CircleAlert {...I} size={16} />
          <span>{notice}</span>
        </div>
      </Presence>
      {hasData && (
        <div className="pm-now">
          <span className="pm-now-k">Now</span>
          <span className="pm-now-name" key={`n-${battle.activeId}`}>
            {name(active)}
          </span>
          <span className="pm-now-k">Up next</span>
          <span className="pm-now-name pm-now-name--next" key={`x-${next.id}`}>
            {name(next)}
          </span>
        </div>
      )}
      <main className="pm-main pm-pmain" data-dim={hasData && status !== 'live'}>
        {!hasData ? (
          status === 'connecting' && variant !== 'a' ? (
            <ol className="pm-list pm-skeleton" aria-label="Loading">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="pm-card pm-skel" />
              ))}
            </ol>
          ) : (
            <p className="pm-empty">{status === 'connecting' ? 'Connecting…' : 'Waiting for the Dungeon Master to share the battle.'}</p>
          )
        ) : (
          <ol className="pm-list pm-plist">
            {sorted.map((c, i) => {
              const pos = i < ai ? 'done' : i === ai ? 'active' : 'todo';
              return (
                <li key={c.id} className="pm-card" data-pos={pos} data-down={c.hp === 0}>
                  {pos === 'active' && (
                    <div className="pm-banner" key={`pb-${battle.round}-${c.id}`}>
                      <span aria-hidden="true">▶</span> NOW
                    </div>
                  )}
                  <div className="pm-card-head">
                    <span className="pm-name">{name(c)}</span>
                    <span className="pm-word">{c.id === 'aelar' || c.id === 'wolf' ? healthWord(c) : ''}</span>
                    <span className="pm-init">{c.init}</span>
                  </div>
                  {c.conds.length > 0 && (
                    <div className="pm-conds">
                      {c.conds.map((x) => (
                        <span key={x} className="pm-cond">
                          {x}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </main>
    </div>
  );
}

/* ---------- switcher ---------- */

function Switcher(p: {
  variant: Variant;
  setVariant: (v: Variant) => void;
  device: Device;
  setDevice: (d: Device) => void;
  reduce: boolean;
  setReduce: (r: boolean) => void;
  slow: boolean;
  setSlow: (s: boolean) => void;
  problem: boolean;
  toggleProblem: () => void;
  reconnect: () => void;
  scheme: Scheme;
  setScheme: (s: Scheme) => void;
}) {
  const step = (d: number) => p.setVariant(VARIANTS[(VARIANTS.indexOf(p.variant) + d + VARIANTS.length) % VARIANTS.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="proto-switcher" role="toolbar" aria-label="Prototype switcher">
      <button type="button" onClick={() => step(-1)} aria-label="Previous variant">
        ←
      </button>
      <span className="proto-switcher--label">
        {p.variant.toUpperCase()} · {VNAME[p.variant]}
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next variant">
        →
      </button>
      <span className="proto-switcher--sep" />
      {(['laptop', 'phone'] as const).map((d) => (
        <button key={d} type="button" aria-pressed={p.device === d} onClick={() => p.setDevice(d)}>
          {d === 'laptop' ? 'Laptop' : 'Phone'}
        </button>
      ))}
      <span className="proto-switcher--sep" />
      <button type="button" aria-pressed={p.reduce} onClick={() => p.setReduce(!p.reduce)}>
        Reduce motion
      </button>
      <button type="button" aria-pressed={p.slow} onClick={() => p.setSlow(!p.slow)}>
        Slow ×5
      </button>
      <span className="proto-switcher--sep" />
      <button type="button" aria-pressed={p.problem} onClick={p.toggleProblem} title="The relay stops answering (share first)">
        Relay problem
      </button>
      <button type="button" onClick={p.reconnect} title="The Player's phone reconnects">
        Player reconnects
      </button>
      <span className="proto-switcher--sep" />
      {SCHEMES.map((s) => (
        <button key={s} type="button" aria-pressed={p.scheme === s} onClick={() => p.setScheme(s)}>
          {s[0].toUpperCase() + s.slice(1)}
        </button>
      ))}
    </div>
  );
}
