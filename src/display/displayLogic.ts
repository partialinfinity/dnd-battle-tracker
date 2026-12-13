export function shouldShowHitPoints(
  hitPoints: number | null | undefined,
  hitPointsShownToPlayers: boolean,
  playerSession: boolean,
) {
  if (hitPoints === undefined || hitPoints === null) return false;
  if (!playerSession) return true;
  return hitPointsShownToPlayers;
}
