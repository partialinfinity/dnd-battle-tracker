import type { CSSProperties } from 'react';

/**
 * The HP bar under the card's header: a pill filled to the share of hit points
 * left, with "24/31" inside. Its lost part is shaded by health (turn.css).
 * Players see a word instead (player/PlayerCard).
 */
export default function HitPointsBar({
  hp,
  maxHp,
  tempHp,
}: {
  hp: number;
  maxHp: number | null | undefined;
  tempHp: number | null | undefined;
}) {
  const max = maxHp ?? hp;
  const left = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  // The lost part lags behind the bar, then catches up (card.css).
  const style = { '--hp-left': `${left}%`, '--hp-lag': `${left}%` } as CSSProperties;

  const temp = tempHp ? `, ${tempHp} temporary` : '';
  return (
    <div
      className="hp-bar"
      style={style}
      role="img"
      aria-label={`${hp} of ${max} hit points${temp}`}
    >
      <span className="hp-bar--text" aria-hidden="true">
        <b>{hp}</b>
        <span className="hp-bar--max">/{max}</span>
        {tempHp ? <span className="hp-bar--temp"> +{tempHp} temp</span> : null}
      </span>
    </div>
  );
}
