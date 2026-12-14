// A Controller's intents, applied by the Dungeon Master (ADR 0004). Each goes
// through the same state manager as the Dungeon Master's own button, on its
// target Creature alone, and only while its sender holds Control of it.
// Anything else leaves the Battle exactly as it was.

import {
  addArmorClassToCreature,
  addNoteToCreature,
  addHitPointsToCreature,
  addTemporaryHealthToCreature,
  damageCreature,
  downOneCreature,
  healCreature,
  removeNoteFromCreature,
  renameCreature,
  stabilizeOneCreature,
} from './CreatureManager';
import { enterInitiative } from './InitiativeEntry';
import { isConditionName } from '../domain/conditions';
import type { Battle, Creature } from '../domain/types';
import type { ControllerIntent, PlayerId } from '../sharing/protocol';
import type { OpenedIntent } from '../sharing/playerMessages';

/** As the HP field reads it: a whole number of at least 1. */
const isAmount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 1;

/** As the AC chip reads it: a whole number of at least 0. */
const isArmorClass = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

const hasCondition = ({ conditions }: Creature, condition: string) =>
  conditions.some(({ text }) => text === condition);

type Op = ControllerIntent['op'];
type IntentOf<O extends Op> = Extract<ControllerIntent, { op: O }>;

/**
 * Each op on the closed list: its arguments checked as the Dungeon Master's
 * form checks them, then the same state manager as their button. Set ops go
 * to whoever wrote last.
 */
const APPLY: {
  [O in Op]: (battle: Battle, intent: IntentOf<O>, creature: Creature) => Battle;
} = {
  damage: (battle, { creatureId, amount }) =>
    isAmount(amount) ? damageCreature(battle, creatureId, amount) : battle,
  heal: (battle, { creatureId, amount }) =>
    isAmount(amount) ? healCreature(battle, creatureId, amount) : battle,
  setInitiative: (battle, { creatureId, initiative }) =>
    Number.isSafeInteger(initiative) ? enterInitiative(battle, creatureId, initiative) : battle,
  setMaxHp: (battle, { creatureId, maxHp }) =>
    isAmount(maxHp) ? addHitPointsToCreature(battle, creatureId, maxHp) : battle,
  setTempHp: (battle, { creatureId, tempHp }, creature) =>
    isAmount(tempHp) && creature.healthPoints !== null && creature.healthPoints !== undefined
      ? addTemporaryHealthToCreature(battle, creatureId, tempHp)
      : battle,
  setAc: (battle, { creatureId, ac }) =>
    isArmorClass(ac) ? addArmorClassToCreature(battle, creatureId, ac) : battle,
  // Not with an Alias: the name is what the Alias stands in front of.
  setName: (battle, { creatureId, name }, creature) =>
    typeof name === 'string' && !creature.alias ? renameCreature(battle, creatureId, name) : battle,
  kill: (battle, { creatureId }) => downOneCreature(battle, creatureId),
  stabilize: (battle, { creatureId }) => stabilizeOneCreature(battle, creatureId),
  // The Dungeon Master's own condition edit, on one Creature: never the
  // selection. Only a change: adding one it has, or removing one it hasn't,
  // leaves the Battle as it was.
  addCondition: (battle, { creatureId, condition }, creature) =>
    isConditionName(condition) && !hasCondition(creature, condition)
      ? addNoteToCreature(battle, creatureId, condition, true)
      : battle,
  removeCondition: (battle, { creatureId, condition }, creature) =>
    isConditionName(condition) && hasCondition(creature, condition)
      ? removeNoteFromCreature(battle, creatureId, { text: condition }, true)
      : battle,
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
  const apply = APPLY[intent.op] as (
    battle: Battle,
    intent: ControllerIntent,
    creature: Creature,
  ) => Battle;
  return apply(battle, intent, creature);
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
