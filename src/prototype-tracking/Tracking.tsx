// PROTOTYPE (#158), throwaway. Three variants of adding, removing and reading
// spells and abilities on the Creature card, switched by ?variant=.
import { useEffect, useSyncExternalStore } from 'react';
import { Crown } from 'lucide-react';
import { setView, useCanAct, useCreatureName, useTracking, useView } from './store';
import VariantA from './VariantA';
import VariantB from './VariantB';
import VariantC from './VariantC';
import './tracking.css';
import './adding.css';

const VARIANTS = { A: 'In the rows', B: 'Spellbook dialog', C: 'Inline, one search' };
type Variant = keyof typeof VARIANTS;

const variantListeners = new Set<() => void>();
const readVariant = (): Variant => {
  const v = new URLSearchParams(window.location.search).get('variant') as Variant;
  return v in VARIANTS ? v : 'A';
};
const useVariant = () =>
  useSyncExternalStore(
    (l) => (variantListeners.add(l), () => variantListeners.delete(l)),
    readVariant,
  );

function cycle(by: number) {
  const keys = Object.keys(VARIANTS) as Variant[];
  const url = new URL(window.location.href);
  url.searchParams.set(
    'variant',
    keys[(keys.indexOf(readVariant()) + by + keys.length) % keys.length],
  );
  window.history.replaceState(null, '', url);
  variantListeners.forEach((l) => l());
}

export default function PrototypeTracking({ id }: { id: number }) {
  const t = useTracking(id);
  const creatureName = useCreatureName(id);
  const variant = useVariant();
  if (!t) return null;
  const Variant = { A: VariantA, B: VariantB, C: VariantC }[variant];
  return <Variant key={variant} id={id} t={t} creatureName={creatureName} />;
}

/** Beside Next turn, so a boss scrolled off screen isn't missed. */
export function CanActNote() {
  const names = useCanAct();
  const { controller } = useView();
  if (controller || names.length === 0) return null;
  return (
    <p className="pt-can-act" role="status">
      <Crown size={14} aria-hidden="true" /> Can act: <b>{names.join(', ')}</b>
    </p>
  );
}

export function PrototypeBar() {
  const variant = useVariant();
  const view = useView();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = 'input, textarea, select, dialog, [contenteditable]';
      if ((e.target as HTMLElement).closest(typing)) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === 'ArrowLeft') cycle(-1);
      if (e.key === 'ArrowRight') cycle(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="pt-floating">
      <div className="pt-switcher">
        <button type="button" aria-label="Previous variant" onClick={() => cycle(-1)}>
          ←
        </button>
        <span>
          {variant} ({VARIANTS[variant]})
        </span>
        <button type="button" aria-label="Next variant" onClick={() => cycle(1)}>
          →
        </button>
        <label>
          <input
            type="checkbox"
            checked={view.controller}
            onChange={(e) => setView({ controller: e.target.checked })}
          />{' '}
          Controller
        </label>
        <label>
          <input
            type="checkbox"
            checked={view.offline}
            onChange={(e) => setView({ offline: e.target.checked })}
          />{' '}
          Offline
        </label>
      </div>
    </div>
  );
}
