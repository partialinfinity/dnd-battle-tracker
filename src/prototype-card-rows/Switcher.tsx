// PROTOTYPE (#216), throwaway: the floating bar, and a sample Battle to try it on.
import { useEffect, useEffectEvent } from 'react';
import { REACTIONS, setParam, usePrototype } from './store';
import { connect } from '../prototype-reaction/reaction';
import '../prototype-reaction/reaction.css';
import { sampleBattle } from './sample';
import type { Battle } from '../domain/types';
import './prototype.css';

export default function Switcher({
  empty,
  setState,
}: {
  empty: boolean;
  setState: React.Dispatch<React.SetStateAction<Battle>>;
}) {
  const { reaction, shield, restores, controller, step } = usePrototype();
  useEffect(() => connect(setState), [setState]);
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
        {reaction}: {REACTIONS[reaction]}
      </span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)}>
        →
      </button>
      <button type="button" onClick={() => setParam('card', controller ? 'dm' : 'controller')}>
        {controller ? "Controller's card" : "DM's card"}
      </button>
      <button
        type="button"
        onClick={() =>
          setParam(
            'chip',
            new URLSearchParams(window.location.search).get('chip') === 'quiet' ? 'icon' : 'quiet',
          )
        }
      >
        Switch chip style
      </button>
      <button type="button" onClick={() => setParam('shield', shield ? 'no' : 'yes')}>
        Shield marks it: {shield ? 'yes' : 'no'}
      </button>
      <button type="button" onClick={() => setParam('previous', restores ? 'leave' : 'restore')}>
        Previous turn: {restores ? 'restores the mark' : 'leaves it'}
      </button>
      <button type="button" onClick={() => setState(sampleBattle())}>
        Reset sample
      </button>
    </div>
  );
}
