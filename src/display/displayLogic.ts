export function getDamageLevel(hp: number, maxHp: number) {
  const injuredLevel = maxHp / 2;
  const badlyInjuredLevel = maxHp / 4;

  if (hp === 0) {
    return { level: 'injured', display: '0' };
  }

  if (hp < badlyInjuredLevel) {
    return { level: 'injured', display: 'Badly injured' };
  }

  if (hp < injuredLevel) {
    return { level: 'injured', display: 'Injured' };
  }

  if (hp < maxHp) {
    return { level: 'damaged', display: 'Damaged' };
  }

  return { level: 'fine', display: 'Fine' };
}

export function shouldShowHitPoints(
  hitPoints: number | null | undefined,
  hitPointsShared: boolean,
  playerSession: boolean,
) {
  if (hitPoints === undefined || hitPoints === null) return false;
  if (!playerSession) return true;
  return hitPointsShared;
}
