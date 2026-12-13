// A Controller's intents, applied by the Dungeon Master (ADR 0004). Each goes
// through the same state manager as the Dungeon Master's own button, on its
// target Creature alone, and only while its sender holds Control of it.
// Anything else leaves the Battle exactly as it was.

import { damageCreature, healCreature } from './CreatureManager';
import type { Battle } from '../domain/types';
import type { ControllerIntent, PlayerId } from '../sharing/protocol';
import type { OpenedIntent } from '../sharing/playerMessages';

/** As the HP field reads it: a whole number of at least 1. */
const isAmount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 1;

type Op = ControllerIntent['op'];
type IntentOf<O extends Op> = Extract<ControllerIntent, { op: O }>;

/**
 * Each op on the closed list: its arguments checked as the Dungeon Master's
 * form checks them, then the same state manager as their button.
 */
const APPLY: { [O in Op]: (battle: Battle, intent: IntentOf<O>) => Battle } = {
  damage: (battle, { creatureId, amount }) =>
    isAmount(amount) ? damageCreature(battle, creatureId, amount) : battle,
  heal: (battle, { creatureId, amount }) =>
    isAmount(amount) ? healCreature(battle, creatureId, amount) : battle,
};

export function applyControllerIntent(
  battle: Battle,
  controllerId: PlayerId,
  intent: ControllerIntent,
): Battle {
  const creature = battle.creatures.find(({ id }) => id === intent.creatureId);
  if (!creature || creature.controllerId !== controllerId) return battle;

  // Its own ops only: never one it inherits, such as toString.
  if (!Object.hasOwn(APPLY, intent.op)) return battle;
  const apply = APPLY[intent.op] as (battle: Battle, intent: ControllerIntent) => Battle;
  return apply(battle, intent);
}

/**
 * An intent as it arrives, past both seals. A counter at or below the sender's
 * high-water mark is a replay, and dropped; any other raises the mark, even
 * when the intent itself is refused. Only saved Controllers have a mark.
 */
export function receiveControllerIntent(
  battle: Battle,
  controllerId: PlayerId,
  { counter, intent }: OpenedIntent,
): Battle {
  const saved = battle.controllers?.[controllerId];
  if (!saved || counter <= saved.highWaterMark) return battle;
  const marked: Battle = {
    ...battle,
    controllers: { ...battle.controllers, [controllerId]: { ...saved, highWaterMark: counter } },
  };
  return applyControllerIntent(marked, controllerId, intent);
}
