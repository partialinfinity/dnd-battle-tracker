// PROTOTYPE (throwaway, branch prototype/visual-theme).
// Three theme directions on the real Dungeon Master app, switchable with
// ?variant=0|a|b|c (0 = the current look) from the floating bar, each in
// System / Light / Dark. Each direction also shows a different candidate spot
// for the real theme toggle.
import { useEffect, useSyncExternalStore } from 'react';
import './tokens.css';
import './skin.css';
import './switcher.css';

const VARIANTS = ['0', 'a', 'b', 'c'] as const;
type Variant = (typeof VARIANTS)[number];
const NAMES: Record<Variant, string> = {
  '0': 'Current look',
  a: 'Ledger',
  b: 'Tome',
  c: 'Arcane HUD',
};
const TOGGLE_SPOT: Record<Variant, Slot | null> = {
  '0': null,
  a: 'toolbar',
  b: 'title',
  c: 'footer',
};
type Slot = 'toolbar' | 'title' | 'footer';

const SCHEMES = ['system', 'light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];

const FONTS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Source+Sans+3:wght@400;600;700&family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@600;700&display=swap';

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function readVariant(): Variant {
  const v = new URLSearchParams(window.location.search).get('variant');
  return (VARIANTS as readonly string[]).includes(v ?? '') ? (v as Variant) : 'b';
}
function readScheme(): Scheme {
  const s = localStorage.getItem('proto-scheme');
  return (SCHEMES as readonly string[]).includes(s ?? '') ? (s as Scheme) : 'system';
}

function apply() {
  const root = document.documentElement;
  const variant = readVariant();
  if (variant === '0') delete root.dataset.protoTheme;
  else root.dataset.protoTheme = variant;
  const scheme = readScheme();
  root.style.colorScheme = scheme === 'system' ? 'light dark' : scheme;
}

export function isPrototypeActive() {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).has('variant');
}

export function setupPrototypeTheme() {
  if (!isPrototypeActive()) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONTS;
  document.head.append(link);
  apply();
}

function setVariant(variant: Variant) {
  const url = new URL(window.location.href);
  url.searchParams.set('variant', variant);
  window.history.replaceState(null, '', url);
  apply();
  emit();
}
function setScheme(scheme: Scheme) {
  localStorage.setItem('proto-scheme', scheme);
  apply();
  emit();
}

const useVariant = () => useSyncExternalStore(subscribe, readVariant);
const useScheme = () => useSyncExternalStore(subscribe, readScheme);

const svg = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};
const ICONS: Record<Scheme, React.ReactNode> = {
  system: (
    <svg {...svg}>
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  ),
  light: (
    <svg {...svg}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  ),
  dark: (
    <svg {...svg}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  ),
};
const LABEL: Record<Scheme, string> = { system: 'System', light: 'Light', dark: 'Dark' };

/** A candidate spot for the real theme toggle; each direction tries one. */
export function ThemeToggleCandidate({ slot }: { slot: Slot }) {
  const variant = useVariant();
  const scheme = useScheme();
  if (!isPrototypeActive() || TOGGLE_SPOT[variant] !== slot) return null;

  if (slot === 'toolbar') {
    // One icon button that cycles System → Light → Dark.
    const next = SCHEMES[(SCHEMES.indexOf(scheme) + 1) % SCHEMES.length];
    return (
      <button
        type="button"
        className="proto-toggle-toolbar"
        title={`Theme: ${LABEL[scheme]} (switch to ${LABEL[next]})`}
        aria-label={`Theme: ${LABEL[scheme]}`}
        onClick={() => setScheme(next)}
      >
        {ICONS[scheme]}
      </button>
    );
  }

  // A three-way segmented control, as radio buttons.
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={`proto-toggle-segmented proto-toggle-${slot}`}
    >
      {SCHEMES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={scheme === s}
          onClick={() => setScheme(s)}
        >
          {ICONS[s]}
          <span>{LABEL[s]}</span>
        </button>
      ))}
    </div>
  );
}

/** The floating bar that flips between directions. Not part of any design. */
export function PrototypeSwitcher() {
  const variant = useVariant();
  const scheme = useScheme();
  const step = (d: number) =>
    setVariant(VARIANTS[(VARIANTS.indexOf(variant) + d + VARIANTS.length) % VARIANTS.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      // Leave arrow keys to the app's own keyboard widgets.
      const widgets =
        'input, textarea, [contenteditable], [role=menu], [role=toolbar], [role=tablist], [role=listbox], [role=radiogroup]';
      if (t.closest(widgets) && !t.closest('.proto-switcher')) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!isPrototypeActive()) return null;
  return (
    <div className="proto-switcher" role="toolbar" aria-label="Prototype switcher">
      <button type="button" onClick={() => step(-1)} aria-label="Previous direction">
        ←
      </button>
      <span className="proto-switcher--label">
        {variant.toUpperCase()} · {NAMES[variant]}
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next direction">
        →
      </button>
      <span className="proto-switcher--sep" />
      {SCHEMES.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={scheme === s}
          onClick={() => setScheme(s)}
          title={LABEL[s]}
        >
          {LABEL[s]}
        </button>
      ))}
    </div>
  );
}
