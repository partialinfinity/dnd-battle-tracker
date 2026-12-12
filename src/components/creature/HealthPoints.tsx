import { getDamageLevel } from '../../display/displayLogic';

function HealthPoints({
  short = false,
  hp,
  maxHp,
  tempHp,
  className,
  playerSession,
}: {
  short?: boolean;
  hp?: number | null;
  maxHp?: number | null;
  tempHp?: number | null;
  className: string;
  playerSession?: boolean;
}) {
  const displayLong = !short && !playerSession;
  const displayTempHp = tempHp !== null && tempHp !== 0;
  // Shown only when the Creature has hit points.
  const { level, display } = getDamageLevel(hp as number, maxHp as number);
  const classes = `health-points--${level} ${className}`;
  const hpLabel = playerSession ? 'Hit Points' : 'Current Hit Points';
  const shortTempHpDisplay = displayTempHp ? ` (+${tempHp})` : '';
  const shortHpDisplay = playerSession ? display : `${hp}${shortTempHpDisplay}`;
  const longHpDisplay = playerSession ? display : hp;

  return (
    <>
      {displayLong && (
        <div className={className}>
          <b>Max Hit Points</b> {maxHp}
        </div>
      )}
      {displayLong && displayTempHp && (
        <div className={className}>
          <b>Temporary Hit Points</b> {tempHp}
        </div>
      )}
      <div className={classes}>
        {short && `HP ${shortHpDisplay}`}
        {!short && (
          <>
            <b>{hpLabel}</b> {longHpDisplay}
          </>
        )}
      </div>
    </>
  );
}

export default HealthPoints;
