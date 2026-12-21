// How fast the Dungeon Master's device takes intents from one Player ID (ADR
// 0008). The relay limits each Player connection, but one Controller could
// open several with the same Player key, so the count is per Player ID, once
// the intent has opened. Held in memory only: nothing is saved.

import type { PlayerId } from './playerIdentity';

/** Well above how fast a person clicks, so no Controller is ever told. */
export const INTENTS_PER_SECOND = 5;

const WINDOW_MS = 1000;

/**
 * Whether to take one more intent from a Player ID, over a sliding second.
 * One that's refused isn't counted, so it never holds the next one back.
 */
export function intentRate(now: () => number = () => performance.now()) {
  const taken = new Map<PlayerId, number[]>();
  return (playerId: PlayerId): boolean => {
    const at = now();
    // A Player ID with nothing in the last second is forgotten, so the map
    // holds only the Player IDs heard from in that second.
    for (const [id, times] of taken) {
      if (at - times[times.length - 1] >= WINDOW_MS) taken.delete(id);
    }
    const recent = (taken.get(playerId) ?? []).filter((time) => at - time < WINDOW_MS);
    const within = recent.length < INTENTS_PER_SECOND;
    if (within) recent.push(at);
    if (recent.length > 0) taken.set(playerId, recent);
    return within;
  };
}
