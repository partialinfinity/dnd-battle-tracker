// Control (ADR 0004): which Player, by Player ID, Controls each Creature, and
// the saved Controllers beside it. A Creature has at most one Controller, and
// a Player stays saved only while they Control at least one Creature.

import type { Battle, Creature, ReleasedControl, SavedController } from '../domain/types';
import type { PlayerId } from '../sharing/playerIdentity';

/** A Player as Control is granted to them: who they are, and what has been heard. */
export type ControllerGrant = { playerId: PlayerId } & SavedController;

/** How many Creatures each Controller Controls. */
export function controlledCounts(creatures: readonly Creature[]): Map<PlayerId, number> {
  const counts = new Map<PlayerId, number>();
  for (const { controllerId } of creatures) {
    if (controllerId) counts.set(controllerId, (counts.get(controllerId) ?? 0) + 1);
  }
  return counts;
}

/**
 * The saved Controllers, keeping only Players who still Control a Creature,
 * and the releases, keeping only those of Creatures still in the Battle.
 */
export function pruneControllers(battle: Battle): Battle {
  return pruneSavedControllers(pruneReleases(battle));
}

function pruneReleases(battle: Battle): Battle {
  const { releases } = battle;
  if (!releases) return battle;
  const ids = new Set(battle.creatures.map(({ id }) => String(id)));
  const kept = Object.entries(releases).filter(([creatureId]) => ids.has(creatureId));
  if (kept.length === Object.keys(releases).length) return battle;
  return { ...battle, releases: Object.fromEntries(kept) };
}

function pruneSavedControllers(battle: Battle): Battle {
  const { controllers } = battle;
  if (!controllers) return battle;
  const holding = controlledCounts(battle.creatures);
  const kept = Object.entries(controllers).filter(([playerId]) => holding.has(playerId));
  if (kept.length === Object.keys(controllers).length) return battle;
  return { ...battle, controllers: Object.fromEntries(kept) };
}

function setController(battle: Battle, creatureId: number, controllerId: PlayerId | null): Battle {
  return {
    ...battle,
    creatures: battle.creatures.map((creature) =>
      creature.id === creatureId ? { ...creature, controllerId } : creature,
    ),
  };
}

/** Grants a Player Control of a Creature, moving it from any other Player. */
export function grantControl(
  battle: Battle,
  creatureId: number,
  { playerId, displayName, highWaterMark }: ControllerGrant,
): Battle {
  if (!battle.creatures.some(({ id }) => id === creatureId)) return battle;
  const saved = battle.controllers?.[playerId];
  const controllers = {
    ...battle.controllers,
    [playerId]: {
      displayName,
      highWaterMark: Math.max(saved?.highWaterMark ?? 0, highWaterMark),
    },
  };
  // The Dungeon Master has decided who Controls it: any release has been seen.
  const granted = dismissRelease(battle, creatureId);
  return pruneControllers({ ...setController(granted, creatureId, playerId), controllers });
}

/**
 * A Controller gives up Control of their own Creature. The Dungeon Master is
 * told who, with what was heard from them, so Control can go straight back.
 */
export function releaseControl(battle: Battle, creatureId: number, controllerId: PlayerId): Battle {
  const creature = battle.creatures.find(({ id }) => id === creatureId);
  const saved = battle.controllers?.[controllerId];
  if (!creature || creature.controllerId !== controllerId || !saved) return battle;
  const release: ReleasedControl = { playerId: controllerId, ...saved };
  return revokeControl(
    { ...battle, releases: { ...battle.releases, [creatureId]: release } },
    creatureId,
  );
}

/**
 * Give back: Control returns to the Player who released it. Their counter's
 * mark is the higher of the release's and the last heard since, so nothing
 * they sent before replays.
 */
export function giveBackControl(battle: Battle, creatureId: number, heardCounter: number): Battle {
  const release = battle.releases?.[creatureId];
  if (!release) return battle;
  return grantControl(battle, creatureId, {
    ...release,
    highWaterMark: Math.max(release.highWaterMark, heardCounter),
  });
}

/** The Dungeon Master has seen a release: it goes, and Control stays as it is. */
export function dismissRelease(battle: Battle, creatureId: number): Battle {
  if (!battle.releases?.[creatureId]) return battle;
  const releases = { ...battle.releases };
  delete releases[creatureId];
  return { ...battle, releases };
}

/** At the next turn every release goes. */
export function forgetReleases<B extends Pick<Battle, 'releases'>>({
  releases: _seen,
  ...battle
}: B): Omit<B, 'releases'> {
  return battle;
}

export function revokeControl(battle: Battle, creatureId: number): Battle {
  return pruneControllers(setController(battle, creatureId, null));
}

/**
 * What a hello tells about a saved Controller: their display name, and how far
 * their counter has come. The mark only ever rises, so no intent replays.
 */
export function rememberHello(
  battle: Battle,
  { playerId, displayName, counter }: { playerId: PlayerId; displayName: string; counter: number },
): Battle {
  const saved = battle.controllers?.[playerId];
  if (!saved) return battle;
  const highWaterMark = Math.max(saved.highWaterMark, counter);
  if (saved.displayName === displayName && saved.highWaterMark === highWaterMark) return battle;
  return {
    ...battle,
    controllers: { ...battle.controllers, [playerId]: { displayName, highWaterMark } },
  };
}

/** Stop Sharing: a new Battle ID means new Player identities. */
export function clearControl<B extends Pick<Battle, 'creatures' | 'releases' | 'controllers'>>(
  battle: B,
): Omit<B, 'releases'> {
  return {
    ...forgetReleases(battle),
    creatures: battle.creatures.map((creature) =>
      creature.controllerId ? { ...creature, controllerId: null } : creature,
    ),
    controllers: {},
  };
}
