// A Controller's intents, applied by the Dungeon Master (ADR 0004). Each goes
// through the same state manager as the Dungeon Master's own button, on its
// target Creature alone, and only while its sender holds Control of it.
// Anything else leaves the Battle exactly as it was.

import {
  addArmorClassToCreature,
  addTotalSpellSlots,
  addUsedSpellSlots,
  addNoteToCreature,
  addHitPointsToCreature,
  addTemporaryHealthToCreature,
  damageCreature,
  downOneCreature,
  healCreature,
  removeNoteFromCreature,
  renameCreature,
  updateNoteForCreature,
  stabilizeOneCreature,
} from './CreatureManager';
import {
  addAbility,
  addSpell,
  changeSpell,
  locateSpell,
  removeSpell,
  setLimitedUseUsed,
  undoRemoval,
} from './SpellsAndAbilitiesManager';
import { enterInitiative } from './InitiativeEntry';
import { answerRecharge } from './RechargeManager';
import { releaseControl } from './ControlManager';
import { setReactionUsed } from './ReactionManager';
import { isConditionName } from '../domain/conditions';
import { isSpellLevel } from '../domain/spellcasting';
import { textWithin } from '../util/text';
import type { Battle, Creature, SpellLevel } from '../domain/types';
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

/** A whole number of at least 0: the pips' and steppers' ranges are the state manager's. */
const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

const isLevel = (value: unknown): value is SpellLevel =>
  typeof value === 'string' && isSpellLevel(value);

// The Dungeon Master's spell and note forms set no limits: a Controller's
// text has its own (ADR 0004).
/** The longest note a Controller can write. */
export const MAX_NOTE_LENGTH = 1000;

/** A spell or ability's id: which one it is, and what it is, the state manager finds. */
const isId = (value: unknown): value is number => Number.isSafeInteger(value);

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** One of the Creature's own notes, by its id. */
const hasNote = ({ notes }: Creature, noteId: unknown): noteId is number =>
  notes.some(({ id }) => id === noteId);

type Op = ControllerIntent['op'];
type IntentOf<O extends Op> = Extract<ControllerIntent, { op: O }>;

/**
 * How much a Controller's Creatures may hold, as JSON. Each one is published
 * twice, in the Shared Battle and in its Controller's part, so without a cap
 * one Controller could make the battle message too big to send to anyone.
 */
export const MAX_CONTROLLED_BYTES = 24 * 1024;

/** The ops that add text: only as far as the cap, and with nothing hidden in it. */
const TEXT_OPS: ReadonlySet<Op> = new Set<Op>([
  'setName',
  'addNote',
  'updateNote',
  'addSpell',
  'addAbility',
  'changeSpell',
  'undoRemoval',
]);

/** A Controller's Creatures as JSON, as it is sent: escaped characters count at their sent size. */
export const controlledBytes = ({ creatures }: Battle, controllerId: PlayerId) =>
  new TextEncoder().encode(
    JSON.stringify(creatures.filter((creature) => creature.controllerId === controllerId)),
  ).byteLength;

// Control and format characters, which show nothing or reorder the text
// around them: all but a line break, a tab, and the joiner that emoji use.
const HIDDEN_CHARACTER = /(?![\n\r\t\u200d])[\p{Cc}\p{Cf}]/u;

/**
 * Whether any text in the intent holds a hidden character. No intent nests
 * deeper than a few levels, so one that does is refused as if it did.
 */
function hasHiddenCharacters(value: unknown, depth = 0): boolean {
  if (typeof value === 'string') return HIDDEN_CHARACTER.test(value);
  if (typeof value !== 'object' || value === null) return false;
  if (depth > 5) return true;
  return Object.values(value).some((inner) => hasHiddenCharacters(inner, depth + 1));
}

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
  setTotalSpellSlots: (battle, { creatureId, level, slots }) =>
    isLevel(level) && isCount(slots)
      ? addTotalSpellSlots(battle, creatureId, level, slots)
      : battle,
  // Only as many as the level has: its pips are all there is to spend.
  setUsedSpellSlots: (battle, { creatureId, level, slots }, { totalSpellSlots }) =>
    isLevel(level) && isCount(slots) && slots <= (totalSpellSlots?.[level] ?? 0)
      ? addUsedSpellSlots(battle, creatureId, level, slots)
      : battle,
  // The state manager checks a spell's name, level, way of use and uses as it
  // checks the Dungeon Master's own, whatever shape they come in.
  addSpell: (battle, { creatureId, spell }) =>
    isObject(spell) ? addSpell(battle, creatureId, spell) : battle,
  addAbility: (battle, { creatureId, ability }) =>
    isObject(ability) ? addAbility(battle, creatureId, ability) : battle,
  // checkedUse refuses usedAs legendaryAction, so a change never touches a Legendary Action.
  changeSpell: (battle, { creatureId, spellId, change }) =>
    isId(spellId) && isObject(change) ? changeSpell(battle, creatureId, spellId, change) : battle,
  // A Legendary Action is the Dungeon Master's alone: never removed or put back.
  removeSpell: (battle, { creatureId, spellId }, { spellsAndAbilities = [] }) =>
    isId(spellId) && locateSpell(spellsAndAbilities, spellId)?.entry.usedAs !== 'legendaryAction'
      ? removeSpell(battle, creatureId, spellId)
      : battle,
  undoRemoval: (battle, { creatureId, spellId }) => {
    const removal = battle.removals?.find(
      (r) => r.creatureId === creatureId && r.spellId === spellId,
    );
    return isId(spellId) && removal?.entry.usedAs !== 'legendaryAction'
      ? undoRemoval(battle, creatureId, spellId)
      : battle;
  },
  setLimitedUseUsed: (battle, { creatureId, limitedUseId, used }) =>
    isId(limitedUseId) && isCount(used)
      ? setLimitedUseUsed(battle, creatureId, limitedUseId, used)
      : battle,
  // Their device rolled the d6: it is checked to be 1 to 6, and the first answer settles it.
  answerRecharge: (battle, { creatureId, limitedUseId, roll }) =>
    isId(limitedUseId) ? answerRecharge(battle, creatureId, limitedUseId, roll) : battle,
  addNote: (battle, { creatureId, text }) => {
    const note = textWithin(text, MAX_NOTE_LENGTH);
    return note ? addNoteToCreature(battle, creatureId, note, false) : battle;
  },
  // A note is found by its id, on this Creature only.
  updateNote: (battle, { creatureId, noteId, text }, creature) => {
    const note = textWithin(text, MAX_NOTE_LENGTH);
    return note && hasNote(creature, noteId)
      ? updateNoteForCreature(battle, creatureId, noteId, note)
      : battle;
  },
  // The chip's own edit: used or not, nothing else.
  setReactionUsed: (battle, { creatureId, used }) =>
    typeof used === 'boolean' ? setReactionUsed(battle, creatureId, used) : battle,
  // The sender Controls it, as checked above: Control ends, and the Dungeon Master is told.
  releaseControl: (battle, { creatureId }, { controllerId }) =>
    controllerId ? releaseControl(battle, creatureId, controllerId) : battle,
  removeNote: (battle, { creatureId, noteId }, creature) =>
    hasNote(creature, noteId)
      ? removeNoteFromCreature(battle, creatureId, { text: '', id: noteId }, false)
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
  if (TEXT_OPS.has(intent.op) && hasHiddenCharacters(intent)) return battle;
  const applied = apply(battle, intent, creature);
  if (!TEXT_OPS.has(intent.op) || applied === battle) return applied;
  const after = controlledBytes(applied, controllerId);
  return after > MAX_CONTROLLED_BYTES && after > controlledBytes(battle, controllerId)
    ? battle
    : applied;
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
