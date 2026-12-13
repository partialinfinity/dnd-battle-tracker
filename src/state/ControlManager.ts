// Control (ADR 0004): which Player, by Player ID, Controls each Creature, and
// the saved Controllers beside it. A Creature has at most one Controller, and
// a Player stays saved only while they Control at least one Creature.

import type { Battle, Creature, SavedController } from '../domain/types';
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

/** The saved Controllers, keeping only Players who still Control a Creature. */
export function pruneControllers(battle: Battle): Battle {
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
  return pruneControllers({ ...setController(battle, creatureId, playerId), controllers });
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
export function clearControl(battle: Battle): Battle {
  return {
    ...battle,
    creatures: battle.creatures.map((creature) =>
      creature.controllerId ? { ...creature, controllerId: null } : creature,
    ),
    controllers: {},
  };
}
