import type { CSSProperties } from 'react';
import { getDamageLevel } from '../../../display/displayLogic';

/**
 * The HP bar under the card's header: a pill filled to the share of hit points
 * left, with "24/31" inside. Its lost part is shaded by health (turn.css). A
 * Player sees how the Creature is doing in words ("Injured"), not numbers.
 */
export default function HitPointsBar({
  hp,
  maxHp,
  tempHp,
  playerSession = false,
}: {
  hp: number;
  maxHp: number | null | undefined;
  tempHp: number | null | undefined;
  playerSession?: boolean;
}) {
  const max = maxHp ?? hp;
  const left = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  // The lost part lags behind the bar, then catches up (card.css).
  const style = { '--hp-left': `${left}%`, '--hp-lag': `${left}%` } as CSSProperties;

  if (playerSession) {
    const { display } = getDamageLevel(hp, max);
    return (
      <div className="hp-bar" style={style} role="img" aria-label={`Hit points: ${display}`}>
        <span className="hp-bar--text" aria-hidden="true">
          <b>{display}</b>
        </span>
      </div>
    );
  }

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
