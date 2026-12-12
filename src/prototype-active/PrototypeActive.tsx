// PROTOTYPE (throwaway, branch prototype/active-creature). Never merged.
//
// Question (wayfinder ticket #65): how is the Active Creature made unmistakable
// at a glance, in the Tome theme, for the Dungeon Master app and the Player
// Session, in dark and light, and for colour-blind users?
//
// Treatments on the real battle screen, switchable with ?variant=0|a|b|c|d:
//   0  Placeholder: Tome's 2px accent ring and accent name (for comparison)
//   A  Banner: a filled "Now" header band on the card, an "Up next" tag
//   B  Initiative rail: a timeline down the left of the list, done / now / next
//   C  Now bar: a sticky summary under the toolbar, plus a bookmark ribbon
//   D  Spotlight: the Active Creature lifted, everyone else quietened
//
// The floating bar also switches Dungeon Master / Player Session (a seeded
// Shared Battle, no relay), simulates colour-vision deficiencies, and on the
// Player view steps the turn. Theme scheme: the toolbar's theme icon.
import { useEffect, useSyncExternalStore } from 'react';
import { isPrototypeActive } from '../prototype-theme/PrototypeTheme';
import seedBattle from '../prototype-theme/seedBattle';
import { nextInitiative } from '../state/InitiativeManager';
import { projectSharedBattle } from '../sharing/projection';
import PlayerApp from '../components/app/PlayerApp';
import type { Battle } from '../domain/types';
import './active.css';

/* ---------- store ---------- */

const VARIANTS = ['0', 'a', 'b', 'c', 'd', 'e'] as const;
type Variant = (typeof VARIANTS)[number];
const NAMES: Record<Variant, string> = {
  '0': 'Placeholder ring',
  a: 'Banner',
  b: 'Initiative rail',
  c: 'Now bar',
  d: 'Spotlight',
  e: 'Banner + quiet rail',
};

type Vision = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'greyscale';
type View = 'dm' | 'player';

const param = (name: string) => new URLSearchParams(window.location.search).get(name);
const readVariant = (): Variant =>
  (VARIANTS as readonly string[]).includes(param('variant') ?? '')
    ? (param('variant') as Variant)
    : 'a';

type Store = { variant: Variant; view: View; vision: Vision; playerBattle: Battle | null };
let store: Store = {
  variant: readVariant(),
  view: param('view') === 'player' ? 'player' : 'dm',
  vision: 'none',
  playerBattle: null,
};
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const useStore = () => useSyncExternalStore(subscribe, () => store);

function apply() {
  const root = document.documentElement;
  root.dataset.protoActive = store.variant;
  root.dataset.protoVision = store.vision;
}
function set(patch: Partial<Store>) {
  store = { ...store, ...patch };
  const url = new URL(window.location.href);
  url.searchParams.set('variant', store.variant);
  if (store.view === 'player') url.searchParams.set('view', 'player');
  else url.searchParams.delete('view');
  window.history.replaceState(null, '', url);
  apply();
  listeners.forEach((l) => l());
}

export function setupPrototypeActive() {
  if (!isPrototypeActive()) return;
  apply();
  // SVG filters approximating colour-vision deficiencies (Machado et al. 2009, severity 1).
  const ns = 'http://www.w3.org/2000/svg';
  const svgEl = document.createElementNS(ns, 'svg');
  svgEl.setAttribute('aria-hidden', 'true');
  svgEl.style.position = 'absolute';
  svgEl.style.width = '0';
  svgEl.style.height = '0';
  svgEl.innerHTML = `
    <filter id="proto-protanopia"><feColorMatrix type="matrix" values="0.152 1.053 -0.205 0 0  0.115 0.786 0.099 0 0  -0.004 -0.048 1.052 0 0  0 0 0 1 0"/></filter>
    <filter id="proto-deuteranopia"><feColorMatrix type="matrix" values="0.367 0.861 -0.228 0 0  0.280 0.673 0.047 0 0  -0.012 0.043 0.969 0 0  0 0 0 1 0"/></filter>
    <filter id="proto-tritanopia"><feColorMatrix type="matrix" values="1.256 -0.077 -0.179 0 0  -0.078 0.931 0.148 0 0  0.005 0.691 0.304 0 0  0 0 0 1 0"/></filter>`;
  document.body.append(svgEl);
}

export const useProtoView = () => useStore().view;

/* ---------- health on the card ---------- */

export type HealthState = 'down' | 'stable' | 'critical' | 'injured' | 'hurt' | 'fine' | 'unknown';

/**
 * How badly off a Creature looks, from only what this viewer may see: a Player
 * without shared hit points learns only down or stabilized. The app has no
 * separate "dead": Kill and 0 HP are both "killed/made unconscious" (not
 * alive, Unconscious); Stabilize makes it alive again, still Unconscious.
 */
export function healthState(
  alive: boolean,
  hp: number | null | undefined,
  maxHp: number | null | undefined,
  showHitPoints: boolean,
  conditions: { text: string }[],
): HealthState {
  if (!alive) return 'down';
  const unconscious = conditions.some(({ text }) => text === 'Unconscious');
  if (unconscious || (showHitPoints && hp === 0)) return 'stable';
  if (!showHitPoints || hp == null || !maxHp) return 'unknown';
  if (hp < maxHp / 4) return 'critical';
  if (hp < maxHp / 2) return 'injured';
  if (hp < maxHp) return 'hurt';
  return 'fine';
}

/* ---------- turn positions ---------- */

export type TurnPosition = 'done' | 'active' | 'next' | 'todo' | 'none';

/** Where each Creature sits relative to the turn in this round. */
export function turnPosition(index: number, activeIndex: number, count: number): TurnPosition {
  if (activeIndex < 0) return 'none';
  if (index === activeIndex) return 'active';
  if (count > 1 && index === (activeIndex + 1) % count) return 'next';
  return index < activeIndex ? 'done' : 'todo';
}

const play = (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
    <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" />
  </svg>
);
const chevrons = (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="m6 17 5-5-5-5M13 17l5-5-5-5" />
  </svg>
);
const check = (
  <svg
    viewBox="0 0 24 24"
    width="12"
    height="12"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5 12.5 10 17 19 7" />
  </svg>
);

/**
 * Drawn beside or on top of each Creature card; what it shows depends on the
 * treatment. The card's aria-label already says "active creature", so these
 * are decoration for sighted users (screen readers get the label).
 */
export function TurnMarker({
  position,
  distance,
}: {
  position: TurnPosition;
  /** Cards from the Active Creature: negative above it, positive below. */
  distance: number;
}) {
  const { variant } = useStore();
  if (!isPrototypeActive()) return null;

  if (variant === 'e') {
    // A's banner and Up next tag, over a quiet rail that fades with distance
    // from the turn. Cards still to come fade more slowly than those done.
    if (position === 'none') return null;
    const steps = Math.abs(distance);
    const fade = distance < 0 ? 0.15 : 0.1;
    const alpha = Math.max(0.35, 1 - steps * fade);
    return (
      <>
        <div
          className={`proto-ac-qrail proto-ac-qrail__${position}`}
          style={{ '--rail-alpha': alpha } as React.CSSProperties}
          aria-hidden="true"
        >
          <span className="proto-ac-qrail--node" />
          {position === 'next' && (
            <span className="proto-ac-qrail--label">
              Up
              <br />
              next
            </span>
          )}
        </div>
        {position === 'active' && (
          <div className="proto-ac-banner" aria-hidden="true">
            {play}
            <span>Now</span>
            <span className="proto-ac-banner--sub">their turn</span>
          </div>
        )}
      </>
    );
  }

  if (variant === 'a') {
    if (position === 'active')
      return (
        <div className="proto-ac-banner" aria-hidden="true">
          {play}
          <span>Now</span>
          <span className="proto-ac-banner--sub">their turn</span>
        </div>
      );
    if (position === 'next')
      return (
        <div className="proto-ac-next-tag" aria-hidden="true">
          {chevrons}
          Up next
        </div>
      );
    return null;
  }

  if (variant === 'b') {
    if (position === 'none') return null;
    return (
      <div className={`proto-ac-rail proto-ac-rail__${position}`} aria-hidden="true">
        <span className="proto-ac-rail--node">
          {position === 'active' && play}
          {position === 'done' && check}
        </span>
        {(position === 'active' || position === 'next') && (
          <span className="proto-ac-rail--label">{position === 'active' ? 'Now' : 'Next'}</span>
        )}
      </div>
    );
  }

  if (variant === 'c') {
    if (position === 'active')
      return (
        <div className="proto-ac-ribbon" aria-hidden="true">
          {play}
          Now
        </div>
      );
    return null;
  }

  if (variant === 'd') {
    if (position === 'active')
      return (
        <div className="proto-ac-spot-tag" aria-hidden="true">
          {play}
          Their turn
        </div>
      );
    if (position === 'next')
      return (
        <div className="proto-ac-spot-next" aria-hidden="true">
          Up next
        </div>
      );
  }
  return null;
}

/** C: the sticky summary under the toolbar. Clicking it brings the card into view. */
export function NowBar({
  activeName,
  nextName,
  round,
  onJump,
}: {
  activeName: string | null;
  nextName: string | null;
  round: number;
  onJump: () => void;
}) {
  const { variant } = useStore();
  if (!isPrototypeActive() || variant !== 'c' || !activeName) return null;
  return (
    <div className="proto-ac-nowbar">
      <button type="button" className="proto-ac-nowbar--now" onClick={onJump}>
        <span className="proto-ac-nowbar--badge">
          {play}
          Now
        </span>
        <span key={`${round}:${activeName}`} className="proto-ac-nowbar--name">
          {activeName}
        </span>
      </button>
      {nextName && (
        <span className="proto-ac-nowbar--next">
          {chevrons}
          <span className="proto-ac-nowbar--next-label">Up next</span> {nextName}
        </span>
      )}
    </div>
  );
}

/* ---------- Player Session preview ---------- */

/** A Player Session fed a seeded Shared Battle, stepped from the floating bar. */
export function PlayerPreview() {
  const { playerBattle } = useStore();
  useEffect(() => {
    if (!store.playerBattle) set({ playerBattle: seedBattle() });
  }, []);
  if (!playerBattle) return null;
  return (
    <PlayerApp
      battleId={playerBattle.battleId ?? null}
      status="live"
      battle={projectSharedBattle(playerBattle as Parameters<typeof projectSharedBattle>[0])}
      onRetry={null}
    />
  );
}

/* ---------- floating switcher (not part of any design) ---------- */

export function PrototypeSwitcher() {
  const s = useStore();
  const step = (d: number) =>
    set({
      variant: VARIANTS[(VARIANTS.indexOf(s.variant) + d + VARIANTS.length) % VARIANTS.length],
    });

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
      <button type="button" onClick={() => step(-1)} aria-label="Previous treatment">
        ←
      </button>
      <span className="proto-switcher--label">
        {s.variant.toUpperCase()} · {NAMES[s.variant]}
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next treatment">
        →
      </button>
      <span className="proto-switcher--sep" />
      <button type="button" aria-pressed={s.view === 'dm'} onClick={() => set({ view: 'dm' })}>
        DM
      </button>
      <button
        type="button"
        aria-pressed={s.view === 'player'}
        onClick={() => set({ view: 'player' })}
      >
        Player
      </button>
      {s.view === 'player' && s.playerBattle && (
        <button
          type="button"
          onClick={() => set({ playerBattle: nextInitiative(s.playerBattle!) })}
          title="The Dungeon Master moves to the next turn"
        >
          Next turn ▸
        </button>
      )}
      <span className="proto-switcher--sep" />
      <select
        aria-label="Simulate colour vision"
        value={s.vision}
        onChange={(e) => set({ vision: e.target.value as Vision })}
      >
        <option value="none">Typical vision</option>
        <option value="protanopia">Protanopia</option>
        <option value="deuteranopia">Deuteranopia</option>
        <option value="tritanopia">Tritanopia</option>
        <option value="greyscale">Greyscale</option>
      </select>
    </div>
  );
}
