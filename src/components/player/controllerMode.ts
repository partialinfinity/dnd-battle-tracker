import { createCreatureManagement, type CreatureManagement } from '../app/creatureManagement';
import { isConditionName } from '../../domain/conditions';
import type { ControllerIntent } from '../../sharing/protocol';

/** How a Controller's own cards act: the Dungeon Master's card, sending intents (ADR 0004). */
export type ControllerMode = {
  /** Sends an intent to the Dungeon Master: false when it couldn't go. */
  send: (intent: ControllerIntent) => boolean;
  /** The Dungeon Master is away or Suspended: the tools grey out, and nothing is sent. */
  away: boolean;
  /** What is on its way to the Dungeon Master, by Creature: "HP", "AC". */
  pending: ReadonlyMap<number, readonly string[]>;
};

/** What the ribbon says is on its way, for each op. */
export const SENDING: Record<ControllerIntent['op'], string> = {
  damage: 'HP',
  heal: 'HP',
  setInitiative: 'Init',
  setMaxHp: 'Max HP',
  setTempHp: 'Temp HP',
  setAc: 'AC',
  setName: 'Name',
  kill: 'Down',
  stabilize: 'Stabilize',
  addCondition: 'Conditions',
  removeCondition: 'Conditions',
};

/** What a tool on a greyed-out card says, in place of acting. */
export const AWAY = 'Paused: the Dungeon Master is away';

const noEdits = createCreatureManagement(() => () => {});

/**
 * The card's own edits, on a Controller's card: those their intents cover
 * send one, and the rest change nothing (their tools aren't offered).
 */
export function controllerEdits({ send }: ControllerMode): CreatureManagement {
  return {
    ...noEdits,
    damageCreature: (creatureId, amount) => send({ op: 'damage', creatureId, amount }),
    healCreature: (creatureId, amount) => send({ op: 'heal', creatureId, amount }),
    addInitiativeToCreature: (creatureId, initiative) =>
      send({ op: 'setInitiative', creatureId, initiative }),
    enterInitiative: (creatureId, initiative) =>
      send({ op: 'setInitiative', creatureId, initiative }),
    addHitPointsToCreature: (creatureId, maxHp) => send({ op: 'setMaxHp', creatureId, maxHp }),
    addTemporaryHealthToCreature: (creatureId, tempHp) =>
      send({ op: 'setTempHp', creatureId, tempHp }),
    addArmorClassToCreature: (creatureId, ac) => send({ op: 'setAc', creatureId, ac }),
    killCreature: (creatureId) => send({ op: 'kill', creatureId }),
    stabilizeCreature: (creatureId) => send({ op: 'stabilize', creatureId }),
    // Conditions only: notes aren't on a Controller's list yet.
    addNoteToCreature: (creatureId, text, isCondition) => {
      if (isCondition && isConditionName(text)) {
        send({ op: 'addCondition', creatureId, condition: text });
      }
    },
    removeNoteFromCreature: (creatureId, { text }, isCondition) => {
      if (isCondition && isConditionName(text)) {
        send({ op: 'removeCondition', creatureId, condition: text });
      }
    },
  };
}
