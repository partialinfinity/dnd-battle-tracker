// The roster: the Players the Dungeon Master has heard from since this page
// loaded, held in memory only, plus the saved Controllers. There's no online
// or offline: a Player joins it with their first hello that opens, and never
// leaves it, except that only the newest 50 who Control nothing are kept, so
// link holders can't grow it without end (ADR 0004).

import type { PlayerId } from './playerIdentity';
import type { SavedController } from '../domain/types';

export type RosterEntry = { playerId: PlayerId; displayName: string };

/** In order of first hello. */
export type Roster = RosterEntry[];

export const MAX_ROSTER_PLAYERS = 50;

const SUFFIX_LENGTH = 4;

/** A display name as anyone reads it: Unnamed Player when it is blank. */
export const displayNameLabel = (displayName: string) => displayName.trim() || 'Unnamed Player';

/** A saved Controller's status before their hello opens on this page. */
export const NOT_HEARD = 'not heard from since reload';

/** The roster after a hello that opened. Controllers never count toward the cap. */
export function heardFrom(
  roster: Roster,
  { playerId, displayName }: RosterEntry,
  isController: (playerId: PlayerId) => boolean = () => false,
): Roster {
  const index = roster.findIndex((entry) => entry.playerId === playerId);
  if (index >= 0) {
    if (roster[index].displayName === displayName) return roster;
    return roster.map((entry, i) => (i === index ? { playerId, displayName } : entry));
  }
  const grown = [...roster, { playerId, displayName }];
  const others = grown.filter((entry) => !isController(entry.playerId));
  const over = others.length - MAX_ROSTER_PLAYERS;
  if (over <= 0) return grown;
  const dropped = new Set(others.slice(0, over));
  return grown.filter((entry) => !dropped.has(entry));
}

/** One Player as the Dungeon Master sees them in the roster. */
export type RosterPlayer = RosterEntry & {
  /** They Control at least one Creature. */
  controller: boolean;
  /** Their hello has opened since this page loaded. */
  heard: boolean;
};

/**
 * Controllers first, then the rest, each in order of first hello; saved
 * Controllers not heard from since reload come last among Controllers.
 */
export function rosterView(
  heard: Roster,
  controllers: Record<PlayerId, SavedController> = {},
): RosterPlayer[] {
  const isController = (playerId: PlayerId) => Object.hasOwn(controllers, playerId);
  const heardIds = new Set(heard.map(({ playerId }) => playerId));
  const players = heard.map((entry) => ({
    ...entry,
    controller: isController(entry.playerId),
    heard: true,
  }));
  const unheard = Object.entries(controllers)
    .filter(([playerId]) => !heardIds.has(playerId))
    .map(([playerId, { displayName }]) => ({
      playerId,
      displayName,
      controller: true,
      heard: false,
    }));
  return [
    ...players.filter(({ controller }) => controller),
    ...unheard,
    ...players.filter(({ controller }) => !controller),
  ];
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
