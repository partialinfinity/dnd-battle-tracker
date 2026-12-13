// The roster: the Players the Dungeon Master has heard from since this page
// loaded, held in memory only. There's no online or offline: a Player joins it
// with their first hello that opens, and never leaves it, except that only the
// newest 50 are kept, so link holders can't grow it without end (ADR 0004).

import type { PlayerId } from './playerIdentity';

export type RosterEntry = { playerId: PlayerId; displayName: string };

/** In order of first hello. */
export type Roster = RosterEntry[];

export const MAX_ROSTER_PLAYERS = 50;

const SUFFIX_LENGTH = 4;

/** A display name as anyone reads it: Unnamed Player when it is blank. */
export const displayNameLabel = (displayName: string) => displayName.trim() || 'Unnamed Player';

/** The roster after a hello that opened. */
export function heardFrom(roster: Roster, { playerId, displayName }: RosterEntry): Roster {
  const index = roster.findIndex((entry) => entry.playerId === playerId);
  if (index >= 0) {
    if (roster[index].displayName === displayName) return roster;
    return roster.map((entry, i) => (i === index ? { playerId, displayName } : entry));
  }
  return [...roster, { playerId, displayName }].slice(-MAX_ROSTER_PLAYERS);
}

/**
 * What the Dungeon Master calls each Player: their display name, or Unnamed
 * Player, with the start of their Player ID when two would read the same.
 */
export function playerLabels(roster: Roster): Map<PlayerId, string> {
  const named = roster.map(({ playerId, displayName }) => ({
    playerId,
    name: displayNameLabel(displayName),
  }));
  const counts = new Map<string, number>();
  for (const { name } of named) counts.set(name, (counts.get(name) ?? 0) + 1);
  return new Map(
    named.map(({ playerId, name }) => [
      playerId,
      counts.get(name)! > 1 ? `${name} · ${playerId.slice(0, SUFFIX_LENGTH)}` : name,
    ]),
  );
}
