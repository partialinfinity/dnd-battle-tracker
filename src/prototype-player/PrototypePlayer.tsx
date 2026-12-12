// PROTOTYPE (throwaway, branch prototype/player-session). Never merged.
//
// Question (wayfinder ticket "How does the Player Session look on a phone in
// the new theme?"): how does the Player Session read in the Tome theme on a
// phone and a laptop: the title, the Session status (connecting, live, paused,
// ended, problems), the toolbar (Round, Turn) and the Creature card as Players
// see it? What Players are shown is settled; this settles how it looks.
//
// One screen at /?player (dev only, `npm run prototype:player`), with in-memory
// stub state: no relay, no storage. Players see the Alias in place of the name,
// hidden Creatures not at all, and health only as a word (as today) when the
// Dungeon Master shows it.
//
// Three layouts, switchable with ?variant=a|b|c (the floating bar, or ← →):
//   A  Mirror: the Dungeon Master's screen with the controls taken out. Same
//      battle toolbar, the Session status as a pill in it plus the slim notice
//      bar under it, the stacked cards on the initiative rail.
//   B  Spotlight: whose turn it is, big, at the top (who is up next under it),
//      and the order as one-line rows below that open on tap. The Session
//      status sits inside the spotlight. On a laptop the spotlight is a column.
//   C  Ribbon: a slim header with a live dot, a scrolling ribbon of initiative
//      tokens, the Creatures as tiles. A Session that isn't live takes over the
//      screen (connecting, can't reach) or lays a card over the last view
//      (paused, ended).
//   D  Mirror + Spotlight (after feedback on A and B): A's toolbar, notice bar,
//      rail and cards; B's Now / Up next as a light line under the toolbar;
//      initiative demoted to a quiet number, the Creature's state leads.
// The bar also switches Laptop / Phone, the Session status, Round 0 / In a
// round, steps the turn as the Dungeon Master would, and the scheme.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BookOpen,
  ChevronDown,
  CircleAlert,
  Info,
  Link2Off,
  Loader,
  Menu,
  Monitor,
  Moon,
  NotebookPen,
  Pause,
  RotateCcw,
  Square,
  Sun,
  Unplug,
} from 'lucide-react';
import tokensRaw from '../prototype-theme/tokens.css?raw';
import '../prototype-theme/switcher.css';
import '../prototype-cards/cards.css';
import './player.css';

export function isPrototypePlayer() {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).has('player');
}

const I = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;
const play = (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
    <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" />
  </svg>
);

/* ---------- stub Shared Battle (already player-safe) ---------- */

type PCreature = {
  id: string;
  name: string; // the Alias when there is one
  init: number | null;
  alive: boolean;
  conditions: string[];
  notes: string[];
  hpShown: boolean;
  hp: number;
  maxHp: number;
};
type Shared = { round: number; activeId: string | null; creatures: PCreature[] };

const mk = (p: Partial<PCreature> & { id: string; name: string }): PCreature => ({
  init: null,
  alive: true,
  conditions: [],
  notes: [],
  hpShown: false,
  hp: 10,
  maxHp: 10,
  ...p,
});

function seed(preset: Preset): Shared {
  const r0 = preset === 'round0';
  const cs = [
    mk({ id: 'aelar', name: 'Aelar', init: 18, hpShown: true, hp: 31, maxHp: 31 }),
    mk({ id: 'g1', name: 'Goblin #1', init: r0 ? null : 15, alive: r0, conditions: r0 ? [] : ['Unconscious'] }),
    mk({ id: 'g2', name: 'Goblin #2', init: r0 ? null : 15, conditions: r0 ? [] : ['Prone'] }),
    mk({ id: 'ghost', name: 'Mysterious glowing shape', init: 14, notes: r0 ? [] : ['Passed through the north wall'] }),
    mk({ id: 'mage', name: 'Mage', init: 14, hpShown: true, hp: r0 ? 40 : 9, maxHp: 40, notes: ['Counterspell ready'], conditions: r0 ? [] : ['Frightened'] }),
    mk({ id: 'brakka', name: 'Brakka', init: r0 ? null : 12, hpShown: true, hp: r0 ? 38 : 0, maxHp: 38, conditions: r0 ? [] : ['Unconscious'] }),
    mk({ id: 'wolf', name: 'Wolf', init: r0 ? null : 6, hpShown: true, hp: r0 ? 11 : 8, maxHp: 11, conditions: r0 ? [] : ['Grappled', 'Poisoned'] }),
  ];
  return { round: r0 ? 0 : 2, activeId: r0 ? null : 'g2', creatures: cs };
}

const sortC = (cs: PCreature[]) =>
  [...cs].sort((a, b) => Number(a.init == null) - Number(b.init == null) || (b.init ?? 0) - (a.init ?? 0));

/** Today's Player words, so Players learn no more than a word's worth. */
function healthWord(c: PCreature): { word: string; level: string; pct: number } {
  if (!c.alive) return { word: 'Down', level: 'down', pct: 0 };
  if (c.hp === 0) return { word: 'Stable at 0', level: 'stable', pct: 0 };
  if (c.hp < c.maxHp / 4) return { word: 'Badly injured', level: 'critical', pct: 15 };
  if (c.hp < c.maxHp / 2) return { word: 'Injured', level: 'injured', pct: 40 };
  if (c.hp < c.maxHp) return { word: 'Damaged', level: 'hurt', pct: 75 };
  return { word: 'Fine', level: 'fine', pct: 100 };
}
function cardHealth(c: PCreature) {
  if (!c.alive) return 'down';
  if (c.hpShown && c.hp === 0) return 'stable';
  if (c.conditions.includes('Unconscious')) return 'stable';
  if (!c.hpShown) return 'fine';
  return healthWord(c).level;
}

type TurnPosition = 'done' | 'active' | 'next' | 'todo';

/* ---------- prototype controls ---------- */

const VARIANTS = ['a', 'b', 'c', 'd'] as const;
type Variant = (typeof VARIANTS)[number];
const VNAME: Record<Variant, string> = { a: 'Mirror', b: 'Spotlight', c: 'Ribbon', d: 'Mirror + Spotlight' };
type Device = 'laptop' | 'phone';
type Preset = 'round0' | 'round';
const STATUSES = ['connecting', 'live', 'waiting', 'stopped', 'unreachable', 'badlink'] as const;
type Status = (typeof STATUSES)[number];
const SNAME: Record<Status, string> = {
  connecting: 'Connecting',
  live: 'Live',
  waiting: 'Paused',
  stopped: 'Ended',
  unreachable: "Can't reach",
  badlink: 'Bad link',
};
const SCHEMES = ['system', 'light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const FONTS =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Source+Sans+3:wght@400;600;700&display=swap';
const SESSION = 'K7Q-4ZP';

/** What each Session status says. `last` = Players keep the last view they saw. */
const STATUS_COPY: Record<Status, { pill: string; title: string; body: string; icon: ReactNode; tone: 'ok' | 'wait' | 'end' | 'bad'; last: boolean }> = {
  connecting: { pill: 'Connecting…', title: 'Joining the battle…', body: 'Connecting to the Dungeon Master.', icon: <Loader {...I} className="pp-spin" />, tone: 'wait', last: false },
  live: { pill: 'Live', title: 'Live', body: 'You see each change as the Dungeon Master makes it.', icon: null, tone: 'ok', last: false },
  waiting: {
    pill: 'Paused',
    title: 'Waiting for the Dungeon Master',
    body: "You're seeing the battle as it last was. If they've stopped sharing, ask them for a new link.",
    icon: <Pause {...I} />,
    tone: 'wait',
    last: true,
  },
  stopped: { pill: 'Ended', title: 'This battle is no longer shared', body: "You're seeing it as it was when sharing stopped.", icon: <Square {...I} />, tone: 'end', last: true },
  unreachable: { pill: "Can't connect", title: "Can't reach this battle", body: 'Check the link with your Dungeon Master.', icon: <Unplug {...I} />, tone: 'bad', last: false },
  badlink: { pill: 'Bad link', title: "This link doesn't lead to a battle", body: 'Ask your Dungeon Master for the Player Session link again.', icon: <Link2Off {...I} />, tone: 'bad', last: false },
};

/* ---------- view model ---------- */

type View = {
  b: Shared;
  sorted: PCreature[];
  pos: Record<string, TurnPosition>;
  active?: PCreature;
  next?: PCreature;
  status: Status;
  phone: boolean;
  secs: number;
  scheme: Scheme;
  setScheme: (s: Scheme) => void;
  retry: () => void;
  hasBattle: boolean;
};

function useView(b: Shared, status: Status, device: Device, scheme: Scheme, setScheme: (s: Scheme) => void, retry: () => void): View {
  const sorted = sortC(b.creatures);
  const ai = sorted.findIndex((c) => c.id === b.activeId);
  const pos: Record<string, TurnPosition> = {};
  sorted.forEach((c, i) => {
    pos[c.id] = ai < 0 ? 'todo' : i < ai ? 'done' : i === ai ? 'active' : i === (ai + 1) % sorted.length ? 'next' : 'todo';
  });
  if (ai >= 0 && ai === sorted.length - 1) pos[sorted[0].id] = 'next';
  return {
    b,
    sorted,
    pos,
    active: sorted[ai],
    next: ai >= 0 ? sorted[(ai + 1) % sorted.length] : undefined,
    status,
    phone: device === 'phone',
    secs: b.round ? ((b.round - 1) * sorted.length + Math.max(0, ai)) * 6 : 0,
    scheme,
    setScheme,
    retry,
    hasBattle: STATUS_COPY[status].last || status === 'live',
  };
}
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* ---------- shared bits ---------- */

function LiveDot({ status }: { status: Status }) {
  const t = STATUS_COPY[status];
  return <span className="pp-dot" data-tone={t.tone} aria-hidden="true" />;
}

function StatusPill({ v }: { v: View }) {
  const t = STATUS_COPY[v.status];
  return (
    <span className="pp-pill" data-tone={t.tone} role="status">
      <LiveDot status={v.status} />
      {t.pill}
    </span>
  );
}

function ThemeRow({ v }: { v: View }) {
  const opts = [
    ['system', <Monitor {...I} size={16} />, 'Auto'],
    ['light', <Sun {...I} size={16} />, 'Light'],
    ['dark', <Moon {...I} size={16} />, 'Dark'],
  ] as const;
  return (
    <div className="pc-menu--theme" role="radiogroup" aria-label="Theme">
      {opts.map(([k, icon, label]) => (
        <button key={k} type="button" role="radio" aria-checked={v.scheme === k} onClick={() => v.setScheme(k)}>
          {icon}
          {label}
        </button>
      ))}
    </div>
  );
}

/** The Player's menu: rules search, theme, about. No Dungeon Master tools. */
function PlayerMenu({ v, align = 'start' }: { v: View; align?: 'start' | 'end' }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="pc-pop">
      <button type="button" className="pc-tb pc-tb--icon" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>
        <Menu {...I} />
      </button>
      {open && (
        <div className={`pc-pop--panel ${align === 'end' ? 'pc-pop--end' : ''}`}>
          <div className="pc-menu">
            <button type="button" className="pc-menu--item">
              <BookOpen {...I} size={18} /> Search the rules
            </button>
            <button type="button" className="pc-menu--item">
              <Info {...I} size={18} /> About D&D Battle Tracker
            </button>
            <ThemeRow v={v} />
          </div>
        </div>
      )}
    </div>
  );
}

function Banner() {
  return (
    <div className="pc-banner" aria-hidden="true">
      {play}
      <span>Now</span>
      <span className="pc-banner--sub">their turn</span>
    </div>
  );
}

/** Health as Players see it: a stepped bar that holds the word, never numbers. */
function HealthBar({ c, size = 'md' }: { c: PCreature; size?: 'sm' | 'md' }) {
  if (!c.hpShown) return null;
  const h = healthWord(c);
  return (
    <div className={`pc-hpbar pc-hpbar--${size} pp-hpbar`} style={{ '--pct': `${h.pct}%` } as React.CSSProperties} role="img" aria-label={`Health: ${h.word}`}>
      <span className="pc-hpbar--txt">{h.word}</span>
    </div>
  );
}

function Conds({ c }: { c: PCreature }) {
  const shown = c.conditions.filter((x) => !(x === 'Unconscious' && !c.alive));
  if (!shown.length) return null;
  return (
    <ul className="pc-conds" aria-label="Conditions">
      {shown.map((x) => (
        <li key={x}>
          <span className="pc-chip pp-chip">{x}</span>
        </li>
      ))}
    </ul>
  );
}

function Notes({ c }: { c: PCreature }) {
  if (!c.notes.length) return null;
  return (
    <ul className="pp-notes" aria-label="Notes">
      {c.notes.map((n) => (
        <li key={n}>
          <NotebookPen {...I} size={14} />
          {n}
        </li>
      ))}
    </ul>
  );
}

function stateWord(c: PCreature) {
  if (!c.alive) return 'Down';
  if (c.conditions.includes('Unconscious')) return 'Unconscious';
  return null;
}

function TurnRail({ pos }: { pos: TurnPosition }) {
  return (
    <div className={`pc-rail pc-rail--${pos}`} aria-hidden="true">
      <span className="pc-rail--dot" />
      {pos === 'next' && (
        <span className="pc-rail--lbl">
          Up
          <br />
          next
        </span>
      )}
    </div>
  );
}

function cardLabel(c: PCreature, pos: TurnPosition) {
  return `${c.name}${pos === 'active' ? ', their turn' : pos === 'next' ? ', up next' : ''}${!c.alive ? ', down' : ''}`;
}

function Skeleton({ n = 4 }: { n?: number }) {
  return (
    <div className="pp-skel" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="pp-skel--card" style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </div>
  );
}

/* ================= A · Mirror ================= */

function NoticeBar({ v }: { v: View }) {
  if (v.status === 'live' || v.status === 'connecting') return null;
  const t = STATUS_COPY[v.status];
  return (
    <div className="pp-notice" data-tone={t.tone} role={t.tone === 'bad' ? 'alert' : 'status'}>
      {t.icon}
      <span>
        <b>{t.title}.</b> {t.body}
      </span>
      <span className="pc-spacer" />
      {v.status === 'unreachable' && (
        <button type="button" className="pp-act" onClick={v.retry}>
          <RotateCcw {...I} size={16} /> Retry
        </button>
      )}
    </div>
  );
}

function VariantA({ v }: { v: View }) {
  const turn = v.b.round === 0 ? 'Not started' : v.active?.name ?? '—';
  return (
    <>
      <header className="pc-bt">
        <PlayerMenu v={v} />
        {!v.phone && <span className="pc-stat"><span className="pc-stat--k">Creatures</span><span className="pc-stat--v">{v.hasBattle ? v.sorted.length : '—'}</span></span>}
        <span className="pc-stat">
          <span className="pc-stat--k">Round</span>
          <span className="pc-stat--v">{v.hasBattle && v.b.round ? v.b.round : '—'}</span>
        </span>
        <span className="pc-stat pc-stat--turn pp-stat--turn">
          <span className="pc-stat--k">Turn</span>
          <span className="pc-stat--v">{v.hasBattle ? turn : '—'}</span>
        </span>
        {!v.phone && (
          <span className="pc-stat">
            <span className="pc-stat--k">Time</span>
            <span className="pc-stat--v">{v.hasBattle && v.b.round ? fmtTime(v.secs) : '—'}</span>
          </span>
        )}
        <span className="pc-spacer" />
        <StatusPill v={v} />
      </header>
      <NoticeBar v={v} />
      <main className="pc-main" data-stale={STATUS_COPY[v.status].last}>
        <div className="pp-titleA">
          <h1>D&D Battle Tracker</h1>
          <p>Player Session {SESSION}</p>
        </div>
        {v.status === 'connecting' && <Skeleton />}
        {(v.status === 'unreachable' || v.status === 'badlink') && (
          <p className="pp-empty">No battle to show yet.</p>
        )}
        {v.hasBattle && (
          <>
            {v.b.round === 0 && <p className="pp-r0">The battle hasn't started. Initiative order shows once it does.</p>}
            <ol className="pc-list" aria-label="Creatures">
              {v.sorted.map((c) => (
                <li key={c.id} className="pc-item" data-turn={v.pos[c.id]}>
                  <TurnRail pos={v.pos[c.id]} />
                  <article className="pc-card pp-cardA" data-health={cardHealth(c)} data-turn={v.pos[c.id]} aria-label={cardLabel(c, v.pos[c.id])}>
                    {v.pos[c.id] === 'active' && <Banner />}
                    <div className="pp-headA">
                      <span className="pc-name">
                        <span className="pc-name--txt">{c.name}</span>
                      </span>
                      <span className="pc-spacer" />
                      {stateWord(c) && <span className="pp-state">{stateWord(c)}</span>}
                      <span className="pp-init" title="Initiative">
                        <span className="pc-inl--k">Init</span> <b>{c.init ?? '—'}</b>
                      </span>
                    </div>
                    <HealthBar c={c} />
                    {(c.conditions.length > 0 || c.notes.length > 0) && (
                      <div className="pp-extras">
                        <Conds c={c} />
                        <Notes c={c} />
                      </div>
                    )}
                  </article>
                </li>
              ))}
            </ol>
          </>
        )}
      </main>
    </>
  );
}

/* ================= B · Spotlight ================= */

function Spotlight({ v }: { v: View }) {
  const t = STATUS_COPY[v.status];
  const a = v.active;
  return (
    <section className="pp-spot" aria-label="Whose turn" data-tone={t.tone}>
      <div className="pp-spot--top">
        <span className="pp-spot--brand">D&D Battle Tracker · {SESSION}</span>
        <span className="pc-spacer" />
        <PlayerMenu v={v} align="end" />
      </div>
      <div className="pp-spot--status" role={t.tone === 'bad' ? 'alert' : 'status'}>
        <LiveDot status={v.status} />
        <span>
          <b>{v.status === 'live' ? 'Live' : t.title}</b>
          {v.status !== 'live' && <span className="pp-spot--why"> {t.body}</span>}
        </span>
        {v.status === 'unreachable' && (
          <button type="button" className="pp-act" onClick={v.retry}>
            <RotateCcw {...I} size={16} /> Retry
          </button>
        )}
      </div>
      {v.status === 'connecting' && <div className="pp-spot--now pp-skel--line" aria-hidden="true" />}
      {v.hasBattle && (
        <>
          {v.b.round === 0 ? (
            <div className="pp-spot--now">
              <span className="pp-spot--k">Getting ready</span>
              <span className="pp-spot--name">The battle hasn't started</span>
            </div>
          ) : (
            <div className="pp-spot--now" key={a?.id}>
              <span className="pp-spot--k">{play} Now</span>
              <span className="pp-spot--name">{a?.name}</span>
              {v.next && (
                <span className="pp-spot--next">
                  Up next · <b>{v.next.name}</b>
                </span>
              )}
            </div>
          )}
          <dl className="pp-spot--stats">
            <div>
              <dt>Round</dt>
              <dd>{v.b.round || '—'}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{v.b.round ? fmtTime(v.secs) : '—'}</dd>
            </div>
            <div>
              <dt>Creatures</dt>
              <dd>{v.sorted.length}</dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}

function RowB({ c, pos }: { c: PCreature; pos: TurnPosition }) {
  const [open, setOpen] = useState(false);
  const more = c.conditions.filter((x) => !(x === 'Unconscious' && !c.alive)).length + c.notes.length;
  const h = c.hpShown ? healthWord(c) : null;
  return (
    <li className="pp-row" data-turn={pos} data-health={cardHealth(c)}>
      <button type="button" className="pp-row--main" aria-expanded={more ? open : undefined} onClick={() => more && setOpen(!open)} aria-label={cardLabel(c, pos)}>
        <span className="pp-row--init">{c.init ?? '—'}</span>
        <span className="pp-row--name">
          {c.name}
          {pos === 'next' && <span className="pp-row--tag">Up next</span>}
        </span>
        {stateWord(c) ? <span className="pp-state">{stateWord(c)}</span> : h && <span className="pp-word" data-level={h.level}>{h.word}</span>}
        {more > 0 && (
          <span className="pp-row--more">
            {more}
            <ChevronDown {...I} size={16} className={open ? 'pp-flip' : ''} />
          </span>
        )}
      </button>
      {open && (
        <div className="pp-row--detail">
          <Conds c={c} />
          <Notes c={c} />
        </div>
      )}
    </li>
  );
}

function VariantB({ v }: { v: View }) {
  return (
    <div className={`pp-b ${v.phone ? '' : 'pp-b--wide'}`} data-stale={STATUS_COPY[v.status].last}>
      <Spotlight v={v} />
      <main className="pp-b--list">
        {v.status === 'connecting' && <Skeleton n={5} />}
        {v.hasBattle && (
          <ol className="pp-rows" aria-label="Initiative order">
            {v.sorted.map((c) => (
              <RowB key={c.id} c={c} pos={v.pos[c.id]} />
            ))}
          </ol>
        )}
      </main>
    </div>
  );
}

/* ================= C · Ribbon ================= */

function initials(n: string) {
  const w = n.replace(/#/g, '').split(/\s+/).filter(Boolean);
  return (w.length > 1 && /^\d+$/.test(w[1]) ? w[0][0] + w[1] : w.slice(0, 2).map((x) => x[0]).join('')).toUpperCase();
}

function TakeOver({ v }: { v: View }) {
  const t = STATUS_COPY[v.status];
  return (
    <div className="pp-take" role={t.tone === 'bad' ? 'alert' : 'status'}>
      <span className="pp-take--icon" data-tone={t.tone}>
        {v.status === 'connecting' ? <Loader {...I} size={36} className="pp-spin" /> : v.status === 'badlink' ? <Link2Off {...I} size={36} /> : <CircleAlert {...I} size={36} />}
      </span>
      <h2>{t.title}</h2>
      <p>{t.body}</p>
      {v.status === 'unreachable' && (
        <button type="button" className="pc-primary" onClick={v.retry}>
          <RotateCcw {...I} /> Try again
        </button>
      )}
      <p className="pp-take--id">Player Session {SESSION}</p>
    </div>
  );
}

function VariantC({ v }: { v: View }) {
  const t = STATUS_COPY[v.status];
  const takeover = !v.hasBattle;
  return (
    <>
      <header className="pp-cbar">
        <span className="pp-cbar--title">
          <span className="pp-cbar--brand">D&D Battle Tracker</span>
          <span className="pp-cbar--sub">
            <LiveDot status={v.status} /> {t.pill} · {SESSION}
          </span>
        </span>
        <span className="pc-spacer" />
        {v.hasBattle && (
          <span className="pp-cbar--round">
            Round <b>{v.b.round || '—'}</b>
            {!v.phone && v.b.round > 0 && <span className="pp-cbar--time"> · {fmtTime(v.secs)}</span>}
          </span>
        )}
        <PlayerMenu v={v} align="end" />
      </header>
      {takeover ? (
        <TakeOver v={v} />
      ) : (
        <div className="pp-c" data-stale={t.last}>
          <nav className="pp-ribbon" aria-label="Initiative order">
            <ol>
              {v.sorted.map((c) => (
                <li key={c.id} data-turn={v.pos[c.id]} data-health={cardHealth(c)}>
                  <span className="pp-tok" title={c.name}>
                    {initials(c.name)}
                  </span>
                  <span className="pp-tok--lbl">{v.pos[c.id] === 'active' ? 'Now' : v.pos[c.id] === 'next' ? 'Next' : c.init ?? '—'}</span>
                </li>
              ))}
            </ol>
          </nav>
          {v.b.round === 0 && <p className="pp-r0">The battle hasn't started yet.</p>}
          <main className="pp-tiles">
            {v.sorted.map((c) => {
              const pos = v.pos[c.id];
              return (
                <article key={c.id} className="pp-tile" data-turn={pos} data-health={cardHealth(c)} aria-label={cardLabel(c, pos)}>
                  <div className="pp-tile--head">
                    <span className="pp-tile--init">{c.init ?? '—'}</span>
                    <span className="pp-tile--name">{c.name}</span>
                    {pos === 'active' && <span className="pp-tile--now">{play} Now</span>}
                    {pos === 'next' && <span className="pp-tile--nx">Next</span>}
                  </div>
                  {stateWord(c) && <span className="pp-state">{stateWord(c)}</span>}
                  <HealthBar c={c} size="sm" />
                  <Conds c={c} />
                  <Notes c={c} />
                </article>
              );
            })}
          </main>
          {t.last && (
            <div className="pp-overlay" role="status">
              {t.icon}
              <div>
                <b>{t.title}</b>
                <p>{t.body}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/* ================= D · Mirror + Spotlight ================= */
// Feedback on A/B: keep A's likeness to the Dungeon Master's screen (easy to
// compare, easy to debug), take B's simplicity and its "Now / Up next" read,
// but no big solid block, and the Creature (not its initiative) leads.

function SpotLine({ v }: { v: View }) {
  if (!v.hasBattle) return null;
  if (v.b.round === 0)
    return (
      <div className="pp-spotline" role="status">
        <span className="pp-spotline--k">Getting ready</span>
        <span>The battle hasn't started</span>
      </div>
    );
  return (
    <div className="pp-spotline" aria-live="polite">
      <span className="pp-spotline--now" key={v.active?.id}>
        <span className="pp-spotline--k">{play} Now</span>
        <b>{v.active?.name}</b>
      </span>
      {v.next && (
        <span className="pp-spotline--next">
          <span className="pp-spotline--k">Up next</span>
          {v.next.name}
        </span>
      )}
    </div>
  );
}

function CardD({ c, pos }: { c: PCreature; pos: TurnPosition }) {
  const sw = stateWord(c);
  return (
    <article className="pc-card pp-cardA pp-cardD" data-health={cardHealth(c)} data-turn={pos} aria-label={cardLabel(c, pos)}>
      {pos === 'active' && <Banner />}
      <div className="pp-headA">
        <span className="pc-name">
          <span className="pc-name--txt">{c.name}</span>
        </span>
        {sw && <span className="pp-state">{sw}</span>}
        <span className="pc-spacer" />
        <span className="pp-initD" title="Initiative">
          {c.init ?? '—'}
          <span className="pc-sr"> initiative</span>
        </span>
      </div>
      <HealthBar c={c} />
      <Conds c={c} />
      <Notes c={c} />
    </article>
  );
}

function VariantD({ v }: { v: View }) {
  return (
    <>
      <header className="pc-bt">
        <PlayerMenu v={v} />
        <span className="pp-brandD">
          <span className="pp-brandD--t">D&D Battle Tracker</span>
          <span className="pp-brandD--s">Player Session {SESSION}</span>
        </span>
        <span className="pc-spacer" />
        <span className="pc-stat">
          <span className="pc-stat--k">Round</span>
          <span className="pc-stat--v">{v.hasBattle && v.b.round ? v.b.round : '—'}</span>
        </span>
        {!v.phone && (
          <span className="pc-stat">
            <span className="pc-stat--k">Time</span>
            <span className="pc-stat--v">{v.hasBattle && v.b.round ? fmtTime(v.secs) : '—'}</span>
          </span>
        )}
        <StatusPill v={v} />
      </header>
      <NoticeBar v={v} />
      <SpotLine v={v} />
      <main className="pc-main" data-stale={STATUS_COPY[v.status].last}>
        {v.status === 'connecting' && <Skeleton />}
        {(v.status === 'unreachable' || v.status === 'badlink') && <p className="pp-empty">No battle to show yet.</p>}
        {v.hasBattle && (
          <ol className="pc-list" aria-label="Creatures">
            {v.sorted.map((c) => (
              <li key={c.id} className="pc-item" data-turn={v.pos[c.id]}>
                <TurnRail pos={v.pos[c.id]} />
                <CardD c={c} pos={v.pos[c.id]} />
              </li>
            ))}
          </ol>
        )}
      </main>
    </>
  );
}

/* ---------- switcher, state, root ---------- */

function StatePanel({ v, variant, device }: { v: View; variant: Variant; device: Device }) {
  const lines = [
    `variant ${variant} · ${device} · status ${v.status} · round ${v.b.round}`,
    `active ${v.active?.name ?? '—'} · next ${v.next?.name ?? '—'}`,
    ...v.sorted.map(
      (c) =>
        `${String(c.init ?? '?').padStart(3)}  ${c.name.padEnd(26)} ${c.hpShown ? healthWord(c).word : '(health hidden)'}${c.alive ? '' : ' DOWN'}${c.conditions.length ? ` [${c.conditions.join(',')}]` : ''}${c.notes.length ? ` notes:${c.notes.length}` : ''}`,
    ),
    '(Owlbear is Hidden from Players; Ghost shows its Alias.)',
  ];
  return (
    <details className="pc-state">
      <summary>State</summary>
      <pre>{lines.join('\n')}</pre>
    </details>
  );
}

function Switcher(p: {
  variant: Variant;
  setVariant: (v: Variant) => void;
  device: Device;
  setDevice: (d: Device) => void;
  status: Status;
  setStatus: (s: Status) => void;
  preset: Preset;
  setPreset: (p: Preset) => void;
  next: () => void;
  scheme: Scheme;
  setScheme: (s: Scheme) => void;
}) {
  const step = (d: number) => p.setVariant(VARIANTS[(VARIANTS.indexOf(p.variant) + d + VARIANTS.length) % VARIANTS.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable], [role=radiogroup]') && !t.closest('.proto-switcher')) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="proto-switcher pp-switcher" role="toolbar" aria-label="Prototype switcher">
      <button type="button" onClick={() => step(-1)} aria-label="Previous layout">
        ←
      </button>
      <span className="proto-switcher--label">
        {p.variant.toUpperCase()} · {VNAME[p.variant]}
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next layout">
        →
      </button>
      <span className="proto-switcher--sep" />
      {(['laptop', 'phone'] as const).map((d) => (
        <button key={d} type="button" aria-pressed={p.device === d} onClick={() => p.setDevice(d)}>
          {d === 'laptop' ? 'Laptop' : 'Phone'}
        </button>
      ))}
      <span className="proto-switcher--sep" />
      <select value={p.status} onChange={(e) => p.setStatus(e.target.value as Status)} aria-label="Session status">
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {SNAME[s]}
          </option>
        ))}
      </select>
      <span className="proto-switcher--sep" />
      <button type="button" aria-pressed={p.preset === 'round0'} onClick={() => p.setPreset('round0')}>
        Round 0
      </button>
      <button type="button" aria-pressed={p.preset === 'round'} onClick={() => p.setPreset('round')}>
        In a round
      </button>
      <button type="button" onClick={p.next} title="Advance the turn, as the Dungeon Master would">
        DM: Next ▸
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

const tome = tokensRaw.match(/:root\[data-proto-theme='b'\]\s*\{[\s\S]*?\n\}/)![0].replace(/^:root\[data-proto-theme='b'\]/, '.pc-root');

export default function PrototypePlayer() {
  const q = new URLSearchParams(window.location.search);
  const [variant, setVariant] = useState<Variant>(() => ((VARIANTS as readonly string[]).includes(q.get('variant') ?? '') ? (q.get('variant') as Variant) : 'a'));
  const [device, setDevice] = useState<Device>(q.get('device') === 'laptop' ? 'laptop' : 'phone');
  const [status, setStatus] = useState<Status>(() => ((STATUSES as readonly string[]).includes(q.get('status') ?? '') ? (q.get('status') as Status) : 'live'));
  const [preset, setPresetState] = useState<Preset>(q.get('preset') === 'round0' ? 'round0' : 'round');
  const [scheme, setSchemeState] = useState<Scheme>(() => {
    const s = localStorage.getItem('proto-scheme');
    return (SCHEMES as readonly string[]).includes(s ?? '') ? (s as Scheme) : 'system';
  });
  const [battle, setBattle] = useState<Shared>(() => seed(preset));

  const setScheme = (s: Scheme) => {
    localStorage.setItem('proto-scheme', s);
    setSchemeState(s);
  };
  const setPreset = (p: Preset) => {
    setPresetState(p);
    setBattle(seed(p));
  };
  const next = () =>
    setBattle((b) => {
      const s = sortC(b.creatures);
      if (b.round === 0) {
        const withInit = b.creatures.map((c, i) => (c.init == null ? { ...c, init: 10 - i } : c));
        return { ...b, creatures: withInit, round: 1, activeId: sortC(withInit)[0].id };
      }
      const i = s.findIndex((c) => c.id === b.activeId);
      const ni = (i + 1) % s.length;
      return { ...b, activeId: s[ni].id, round: ni === 0 ? b.round + 1 : b.round };
    });
  const retry = () => {
    setStatus('connecting');
    setTimeout(() => setStatus('live'), 1200);
  };

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('variant', variant);
    url.searchParams.set('device', device);
    url.searchParams.set('status', status);
    url.searchParams.set('preset', preset);
    window.history.replaceState(null, '', url);
  }, [variant, device, status, preset]);

  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTS;
    document.head.append(link);
    const style = document.createElement('style');
    style.textContent = tome;
    document.head.append(style);
    document.title = 'PROTOTYPE · Player Session';
    return () => {
      link.remove();
      style.remove();
    };
  }, []);

  const v = useView(battle, status, device, scheme, setScheme, retry);
  const Variant = useMemo(() => ({ a: VariantA, b: VariantB, c: VariantC, d: VariantD })[variant], [variant]);

  return (
    <>
      <div className="pc-root pp-root" style={{ colorScheme: scheme === 'system' ? 'light dark' : scheme }} data-variant={variant}>
        <div className={`pc-stage pc-stage--${device}`}>
          <div className="pc-screen">
            <Variant v={v} />
          </div>
        </div>
      </div>
      <StatePanel v={v} variant={variant} device={device} />
      <Switcher
        variant={variant}
        setVariant={setVariant}
        device={device}
        setDevice={setDevice}
        status={status}
        setStatus={setStatus}
        preset={preset}
        setPreset={setPreset}
        next={next}
        scheme={scheme}
        setScheme={setScheme}
      />
    </>
  );
}
