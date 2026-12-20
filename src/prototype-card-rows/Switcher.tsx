// PROTOTYPE (#216), throwaway: the floating bar, and a sample Battle to try it on.
import { useEffect, useEffectEvent } from 'react';
import { setParam, usePrototype, VARIANTS } from './store';
import { sampleBattle } from './sample';
import type { Battle } from '../domain/types';
import './prototype.css';

export default function Switcher({
  empty,
  setState,
}: {
  empty: boolean;
  setState: (battle: Battle) => void;
}) {
  const { variant, controller, step, label, nextName } = usePrototype();
  const load = useEffectEvent(() => setState(sampleBattle()));

  useEffect(() => {
    if (empty) load();
  }, [empty]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const typing = (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]');
    if (typing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="proto-bar">
      <button type="button" aria-label="Previous variant" onClick={() => step(-1)}>
        ←
      </button>
      <span className="proto-bar--name">
        {variant}: {VARIANTS[variant]}
      </span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)}>
        →
      </button>
      <button type="button" onClick={() => setParam('card', controller ? 'dm' : 'controller')}>
        {controller ? "Controller's card" : "DM's card"}
      </button>
      {variant === 'B' && (
        <button type="button" onClick={nextName}>
          Name: {label}
        </button>
      )}
      <button type="button" onClick={() => setState(sampleBattle())}>
        Reset sample
      </button>
    </div>
  );
}
