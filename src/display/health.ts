import type { DisplayedCondition } from '../domain/types';

/**
 * How badly off a Creature looks, from only what this viewer may see. A
 * Player without its hit points learns only down or stabilized, never how
 * wounded it is. Down is not alive (killed, or made unconscious at 0 HP);
 * stabilized is alive but Unconscious.
 */
export type HealthState = 'down' | 'stable' | 'critical' | 'injured' | 'hurt' | 'fine' | 'unknown';

export function healthState({
  alive,
  hp,
  maxHp,
  showHitPoints,
  conditions,
}: {
  alive: boolean;
  hp: number | null | undefined;
  maxHp: number | null | undefined;
  showHitPoints: boolean;
  conditions: Pick<DisplayedCondition, 'text'>[];
}): HealthState {
  if (!alive) return 'down';
  if (conditions.some(({ text }) => text === 'Unconscious')) return 'stable';
  if (!showHitPoints || hp == null || !maxHp) return 'unknown';
  if (hp < maxHp / 4) return 'critical';
  if (hp < maxHp / 2) return 'injured';
  if (hp < maxHp) return 'hurt';
  return 'fine';
}
