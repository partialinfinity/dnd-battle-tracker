function getTime(startTime: number, endTime: number | undefined) {
  if (endTime) {
    return endTime - startTime;
  }
  return startTime;
}

function getRound(startRound: number | undefined, endRound: number | undefined) {
  if (startRound !== undefined && endRound !== undefined) {
    if (endRound === 0) {
      return endRound;
    }

    if (startRound === 0) {
      return endRound - startRound - 1;
    }

    return endRound - startRound;
  }
  return startRound;
}

function Timer({
  startRound,
  endRound,
  startTime,
  endTime,
  className,
}: {
  startRound?: number;
  endRound?: number;
  startTime: number;
  endTime?: number;
  className: string;
}) {
  const time = getTime(startTime, endTime);
  const round = getRound(startRound, endRound);
  const showRound = round !== undefined;

  const minutes = Math.floor(time / 60.0);
  const remainingSeconds = time % 60;

  const roundAriaLabel = showRound ? `${round} rounds ` : '';
  const timeAriaLabel = `${minutes} minutes ${remainingSeconds} seconds`;

  const displayMinutes = minutes.toLocaleString('en', { minimumIntegerDigits: 2 });
  const displaySeconds = remainingSeconds.toLocaleString('en', { minimumIntegerDigits: 2 });

  return (
    <span className={className} aria-label={roundAriaLabel + timeAriaLabel}>
      {showRound && `${round} round${round === 1 ? '' : 's'}; `}
      {`${displayMinutes}:${displaySeconds}`}
    </span>
  );
}

export default Timer;
