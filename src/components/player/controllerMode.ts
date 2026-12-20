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
  setTotalSpellSlots: 'Spell slots',
  setUsedSpellSlots: 'Spell slots',
  addSpell: 'Spells',
  addAbility: 'Spells',
  changeSpell: 'Spells',
  removeSpell: 'Spells',
  undoRemoval: 'Spells',
  setLimitedUseUsed: 'Spells',
  answerRecharge: 'Spells',
  addNote: 'Notes',
  updateNote: 'Notes',
  removeNote: 'Notes',
  setReactionUsed: 'Reaction',
  releaseControl: 'Release',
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
    addNoteToCreature: (creatureId, text, isCondition) => {
      if (!isCondition) send({ op: 'addNote', creatureId, text });
      else if (isConditionName(text)) send({ op: 'addCondition', creatureId, condition: text });
    },
    updateNoteForCreature: (creatureId, noteId, text) =>
      send({ op: 'updateNote', creatureId, noteId, text }),
    removeNoteFromCreature: (creatureId, { text, id }, isCondition) => {
      if (!isCondition) {
        if (typeof id === 'number') send({ op: 'removeNote', creatureId, noteId: id });
      } else if (isConditionName(text)) {
        send({ op: 'removeCondition', creatureId, condition: text });
      }
    },
    addTotalSpellSlots: (creatureId, level, slots) =>
      send({ op: 'setTotalSpellSlots', creatureId, level, slots }),
    addUsedSpellSlots: (creatureId, level, slots) =>
      send({ op: 'setUsedSpellSlots', creatureId, level, slots }),
    addSpell: (creatureId, spell) => send({ op: 'addSpell', creatureId, spell }),
    addAbility: (creatureId, ability) => send({ op: 'addAbility', creatureId, ability }),
    changeSpell: (creatureId, spellId, change) =>
      send({ op: 'changeSpell', creatureId, spellId, change }),
    removeSpell: (creatureId, spellId) => send({ op: 'removeSpell', creatureId, spellId }),
    undoRemoval: (creatureId, spellId) => send({ op: 'undoRemoval', creatureId, spellId }),
    setLimitedUseUsed: (creatureId, limitedUseId, used) =>
      send({ op: 'setLimitedUseUsed', creatureId, limitedUseId, used }),
    answerRecharge: (creatureId, limitedUseId, roll) =>
      send({ op: 'answerRecharge', creatureId, limitedUseId, roll }),
    setReactionUsed: (creatureId, used) => send({ op: 'setReactionUsed', creatureId, used }),
  };
}
