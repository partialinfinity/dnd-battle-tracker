export function shouldShowHitPoints(
  hitPoints: number | null | undefined,
  hitPointsShared: boolean,
  playerSession: boolean,
) {
  if (hitPoints === undefined || hitPoints === null) return false;
  if (!playerSession) return true;
  return hitPointsShared;
}
