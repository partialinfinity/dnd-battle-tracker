// The one check every Battle from outside the app passes before it is used
// (ADR 0009): a Battle file, the autosave, and what Players and Controllers
// are sent. types.ts stays the source of truth: each schema is checked against
// its type below, so a field added there without one here fails tsc.
//
// Unknown keys are dropped, not refused, so older files with extra fields
// still load. Counts are bounded here and nowhere else: rendering trusts the
// values it is given.

import * as v from 'valibot';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_LIMITED_USES,
  MAX_SPELLS_AND_ABILITIES,
  MAX_SPELL_NAME_LENGTH,
  maxSpellSlots,
} from './spellcasting';
import {
  MAX_CONDITIONS,
  MAX_CREATURES,
  MAX_STORED_CREATURES,
  MAX_CREATURE_NAME_LENGTH,
  MAX_NOTES,
  MAX_NOTE_LENGTH,
} from './limits';
import { isSecret, type Secret } from '../sharing/secret';
import { MAX_DISPLAY_NAME_LENGTH } from '../sharing/playerIdentity';
import type {
  AtWillSpell,
  Condition,
  Creature,
  DiceTerm,
  KeptDiceRoll,
  LegendaryAction,
  Limit,
  LimitedUse,
  Note,
  RechargePrompt,
  ReleasedControl,
  SavedBattle,
  SavedController,
  SlotSpell,
  Spell,
  SpellLevel,
  SpellSlots,
  Uses,
} from './types';

/** The longest id, or link, a Battle holds: an SRD id, a Player ID, a Battle ID. */
const MAX_ID_LENGTH = 200;
/** The most dice terms a roll can have: its notation is at most 500 characters. */
const MAX_DICE_TERMS = 500;

// Building blocks.

/** Any number JSON can hold: never NaN or Infinity. */
export const finite = v.pipe(v.number(), v.finite());
/** A whole number from 0 up to the bound. */
export const count = (max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(max));
/** Text of at most this many characters. */
export const text = (max: number) => v.pipe(v.string(), v.maxLength(max));
export const id = text(MAX_ID_LENGTH);
/** A record with no more than this many entries. */
export const bounded = <T extends v.GenericSchema>(value: T, max: number) =>
  v.pipe(
    v.record(v.string(), value),
    v.check((record) => Object.keys(record).length <= max, `At most ${max} entries`),
  );

// What a Creature holds.

export const conditionSchema = v.object({
  text: text(MAX_CREATURE_NAME_LENGTH),
  appliedAtRound: finite,
  appliedAtSeconds: finite,
  id,
});

export const noteSchema = v.object({
  text: text(MAX_NOTE_LENGTH),
  appliedAtRound: finite,
  appliedAtSeconds: finite,
  id: finite,
});

export const spellSlotsSchema = v.object(
  Object.fromEntries(
    Object.entries(maxSpellSlots).map(([level, max]) => [level, v.optional(count(max))]),
  ) as { [L in SpellLevel]: v.OptionalSchema<ReturnType<typeof count>, undefined> },
);

const usesSchema = v.object({ total: count(MAX_LIMITED_USES), used: count(MAX_LIMITED_USES) });

const diceTermSchema = v.variant('type', [
  v.object({
    type: v.literal('dice'),
    term: text(MAX_DICE_TERMS),
    rolls: v.pipe(v.array(text(10)), v.maxLength(MAX_DICE_TERMS)),
  }),
  v.object({ type: v.picklist(['operator', 'integer']), term: text(MAX_DICE_TERMS) }),
]);

const diceRollSchema = v.object({
  result: v.nullable(finite),
  terms: v.optional(v.pipe(v.array(diceTermSchema), v.maxLength(MAX_DICE_TERMS))),
});

const limitSchema = v.variant('type', [
  v.object({ type: v.picklist(['perDay', 'perRest']) }),
  v.object({ type: v.literal('recharge'), from: count(6) }),
]);

const entry = {
  id: finite,
  name: text(MAX_SPELL_NAME_LENGTH),
  description: v.nullish(text(MAX_DESCRIPTION_LENGTH)),
  srdMonster: v.nullish(id),
  reaction: v.optional(v.boolean()),
};

const spellFields = { srdSpell: v.nullish(id), level: v.nullish(count(9)) };

export const spellSchema = v.object({ ...entry, ...spellFields });

export const atWillSchema = v.object({ ...entry, ...spellFields, usedAs: v.literal('atWill') });
export const slotSpellSchema = v.object({ ...entry, ...spellFields, usedAs: v.literal('slots') });

export const limitedUseSchema = v.object({
  ...entry,
  usedAs: v.literal('limitedUse'),
  limit: limitSchema,
  total: count(MAX_LIMITED_USES),
  used: count(MAX_LIMITED_USES),
  spells: v.pipe(v.array(spellSchema), v.maxLength(MAX_SPELLS_AND_ABILITIES)),
});

const legendaryActionSchema = v.object({
  ...entry,
  usedAs: v.literal('legendaryAction'),
  cost: count(3),
  oncePerTurn: v.boolean(),
  usedThisTurn: v.optional(v.boolean()),
  spell: v.nullish(v.object(spellFields)),
});

export const spellOrAbilitySchema = v.variant('usedAs', [
  atWillSchema,
  slotSpellSchema,
  limitedUseSchema,
  legendaryActionSchema,
]);

export const creatureSchema = v.object({
  name: text(MAX_CREATURE_NAME_LENGTH),
  alias: v.nullish(text(MAX_CREATURE_NAME_LENGTH)),
  initiative: v.nullish(finite),
  initiativeRoll: v.nullish(diceRollSchema),
  initiativeTieBreaker: v.nullish(finite),
  initiativeModifier: v.nullish(finite),
  healthPoints: v.nullish(finite),
  maxHealthPoints: v.nullish(finite),
  armorClass: v.nullish(finite),
  temporaryHealthPoints: v.nullish(finite),
  id: finite,
  alive: v.boolean(),
  conditions: v.pipe(v.array(conditionSchema), v.maxLength(MAX_CONDITIONS)),
  notes: v.pipe(v.array(noteSchema), v.maxLength(MAX_NOTES)),
  locked: v.boolean(),
  shownToPlayers: v.boolean(),
  hitPointsShownToPlayers: v.boolean(),
  totalSpellSlots: v.nullish(spellSlotsSchema),
  usedSpellSlots: v.nullish(spellSlotsSchema),
  spellsAndAbilities: v.optional(
    v.pipe(v.array(spellOrAbilitySchema), v.maxLength(MAX_SPELLS_AND_ABILITIES)),
  ),
  entryIdCount: v.optional(finite),
  legendaryActions: v.nullish(usesSchema),
  legendaryResistance: v.nullish(usesSchema),
  srdMonster: v.nullish(id),
  selected: v.optional(v.boolean()),
  controllerId: v.nullish(id),
  reactionUsed: v.optional(v.boolean()),
  reactionRestoredInRound: v.nullish(finite),
});

// What a Battle holds.

const savedControllerSchema = v.object({
  // A hello's name is held to the same length (playerMessages.ts).
  displayName: text(MAX_DISPLAY_NAME_LENGTH),
  highWaterMark: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

const releasedControlSchema = v.object({ playerId: id, ...savedControllerSchema.entries });

const rechargePromptSchema = v.object({ creatureId: finite, limitedUseId: finite });

/**
 * A Battle holding at most this many Creatures. A save from an older build
 * may hold more than a Battle does now: it is read with more room, then
 * brought within MAX_CREATURES (ADR 0012).
 */
const battleSchemaHolding = (maxCreatures: number) => {
  const creatureIds = v.pipe(v.array(finite), v.maxLength(maxCreatures));
  return v.object({
    creatures: v.pipe(v.array(creatureSchema), v.maxLength(maxCreatures)),
    creatureIdCount: finite,
    activeCreature: v.nullish(finite),
    focusedCreature: v.nullish(finite),
    round: finite,
    turn: v.nullish(finite),
    turns: v.optional(creatureIds),
    battleId: v.optional(id),
    battleSecret: v.optional(
      v.custom<Secret>((value) => typeof value === 'string' && isSecret(value)),
    ),
    // A Battle saved before sharing has none.
    sharing: v.optional(v.picklist(['notShared', 'sharing', 'suspended']), 'notShared'),
    controllers: v.optional(bounded(savedControllerSchema, maxCreatures)),
    releases: v.optional(bounded(releasedControlSchema, maxCreatures)),
    rechargePrompts: v.optional(v.pipe(v.array(rechargePromptSchema), v.maxLength(maxCreatures))),
    legendaryCuesSettled: v.optional(creatureIds),
    // The build that last wrote it, for information: loading puts this build's in its place.
    battleTrackerVersion: v.optional(text(MAX_ID_LENGTH), ''),
    saveFormatVersion: v.pipe(v.number(), v.integer()),
  });
};

export const battleSchema = battleSchemaHolding(MAX_CREATURES);
const storedBattleSchema = battleSchemaHolding(MAX_STORED_CREATURES);

/**
 * A Battle read from a file or the autosave, checked, or null if it isn't one.
 * It may hold up to MAX_STORED_CREATURES: the caller brings it within a Battle's.
 */
export function readBattle(value: unknown): SavedBattle | null {
  const result = v.safeParse(storedBattleSchema, value);
  return result.success ? result.output : null;
}

// Each schema against its type: the same keys, each assignable both ways.

export type Same<A, B> = [A] extends [B]
  ? [B] extends [A]
    ? [Exclude<keyof A, keyof B> | Exclude<keyof B, keyof A>] extends [never]
      ? true
      : false
    : false
  : false;

type Out<S extends v.GenericSchema> = v.InferOutput<S>;

// Releases are keyed by Creature id, which JSON writes as text.
type SavedBattleRead = Omit<SavedBattle, 'releases'> & {
  releases?: Record<string, ReleasedControl>;
};

export const schemasMatchTypes: [
  Same<Out<typeof conditionSchema>, Condition>,
  Same<Out<typeof noteSchema>, Note>,
  Same<Out<typeof spellSlotsSchema>, SpellSlots>,
  Same<Out<typeof usesSchema>, Uses>,
  Same<Out<typeof diceTermSchema>, DiceTerm>,
  Same<Out<typeof diceRollSchema>, KeptDiceRoll>,
  Same<Out<typeof limitSchema>, Limit>,
  Same<Out<typeof spellSchema>, Spell>,
  Same<Out<typeof atWillSchema>, AtWillSpell>,
  Same<Out<typeof slotSpellSchema>, SlotSpell>,
  Same<Out<typeof limitedUseSchema>, LimitedUse>,
  Same<Out<typeof legendaryActionSchema>, LegendaryAction>,
  Same<Out<typeof creatureSchema>, Creature>,
  Same<Out<typeof savedControllerSchema>, SavedController>,
  Same<Out<typeof releasedControlSchema>, ReleasedControl>,
  Same<Out<typeof rechargePromptSchema>, RechargePrompt>,
  Same<Out<typeof battleSchema>, SavedBattleRead>,
] = [
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
];
