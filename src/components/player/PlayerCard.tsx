import type { CSSProperties } from 'react';
import { NotebookPen } from 'lucide-react';
import ConditionChips from '../creature/card/ConditionChips';
import { healthState } from '../../display/health';
import { playerHealth } from '../../display/playerSession';
import type { DisplayedCreature } from '../../domain/types';

/** Down, or Unconscious though alive: said right after the name. */
function stateWord({ alive, conditions }: DisplayedCreature) {
  if (!alive) return 'Down';
  if (conditions.some(({ text }) => text === 'Unconscious')) return 'Unconscious';
  return null;
}

/** A taller bar holding only the word, its fill in steps. Never numbers. */
function PlayerHealthBar({ hp, maxHp }: { hp: number; maxHp: number | null | undefined }) {
  const { word, step } = playerHealth(hp, maxHp);
  return (
    <div
      className="player-health"
      style={{ '--health-step': step } as CSSProperties}
      data-step={step}
      role="img"
      aria-label={`Health: ${word}`}
    >
      <span className="player-health--word" aria-hidden="true">
        {word}
      </span>
    </div>
  );
}

/**
 * A Creature as Players see it: the Dungeon Master's stacked card with every
 * control taken out. Its name (the Alias, where set) leads, then Down or
 * Unconscious, then a small initiative number at the right. Health shows only
 * when shownToPlayers; conditions and notes are always in view.
 */
export default function PlayerCard({
  creature,
  active,
  next,
  first,
}: {
  creature: DisplayedCreature;
  active: boolean;
  next: boolean;
  first: boolean;
}) {
  const { id, name, initiative, alive, conditions, notes, hitPointsShownToPlayers } = creature;
  const { healthPoints, maxHealthPoints } = creature;
  const state = stateWord(creature);
  const showHealth = !!hitPointsShownToPlayers && healthPoints != null;
  const health = healthState({
    alive,
    hp: healthPoints,
    maxHp: maxHealthPoints,
    showHitPoints: showHealth,
    conditions,
  });
  // Down or Unconscious already says so: no chip says it again.
  const chips = state ? conditions.filter(({ text }) => text !== 'Unconscious') : conditions;
  const label = [name, active && 'their turn', next && 'up next', !alive && 'down']
    .filter(Boolean)
    .join(', ');
  const classes = [
    'creature-wrapper',
    'player-card',
    active && 'creature-wrapper__active',
    first && 'creature-wrapper__first',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={classes} aria-label={label} data-creature-id={id} data-health={health}>
      <div className="player-card--header">
        <h2 className="player-card--name">{name}</h2>
        {state && <span className="player-card--state">{state}</span>}
        {initiative != null && (
          <span className="player-card--initiative" title="Initiative">
            {initiative}
            <span className="visually-hidden"> initiative</span>
          </span>
        )}
      </div>
      {showHealth && <PlayerHealthBar hp={healthPoints} maxHp={maxHealthPoints} />}
      {(chips.length > 0 || notes.length > 0) && (
        <div className="player-card--extras">
          <ConditionChips name={name} conditions={chips} />
          {notes.length > 0 && (
            <ul className="player-card--notes" aria-label={`${name} notes`}>
              {notes.map((note) => (
                <li key={note.id}>
                  <NotebookPen size={14} strokeWidth={1.75} aria-hidden="true" />
                  {note.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
