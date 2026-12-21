// What a Player or Controller reads, checked before it is used (ADR 0009):
// the Dungeon Master's messages, once opened, a Controller's part, and the
// relay's own word. Built from the Battle schemas, since a Shared Battle and a
// Controller View are projections of a Battle, with the same limits. Each is
// checked against its type in protocol.ts, so the two can't drift apart.

import * as v from 'valibot';
import {
  atWillSchema,
  bounded,
  conditionSchema,
  count,
  finite,
  id,
  limitedUseSchema,
  noteSchema,
  slotSpellSchema,
  spellSlotsSchema,
  text,
  type Same,
} from '../domain/battleSchema';
import {
  MAX_CONDITIONS,
  MAX_CREATURES,
  MAX_CREATURE_NAME_LENGTH,
  MAX_NOTES,
} from '../domain/limits';
import { MAX_SPELLS_AND_ABILITIES } from '../domain/spellcasting';
import { isBattleId, type BattleId } from './battleId';
import type {
  ControlledCreature,
  ControllerView,
  DungeonMasterMessage,
  RelayToDungeonMasterMessage,
  RelayToPlayerMessage,
  SharedBattle,
  SharedCreature,
} from './protocol';

/** The longest a Controller's part can be, as base64url: under the relay's message limit. */
const MAX_PART_LENGTH = 256 * 1024;

const sharedConditionSchema = v.object({
  ...v.pick(conditionSchema, ['text', 'appliedAtRound', 'appliedAtSeconds']).entries,
  url: v.optional(conditionSchema.entries.url),
  id: v.optional(conditionSchema.entries.id),
});

const conditions = v.pipe(v.array(sharedConditionSchema), v.maxLength(MAX_CONDITIONS));
const notes = v.pipe(v.array(noteSchema), v.maxLength(MAX_NOTES));
const name = text(MAX_CREATURE_NAME_LENGTH);

const sharedCreatureSchema = v.object({
  id: finite,
  name,
  initiative: v.nullish(finite),
  initiativeTieBreaker: v.nullish(finite),
  alive: v.boolean(),
  conditions,
  notes,
  shownToPlayers: v.literal(true),
  hitPointsShownToPlayers: v.boolean(),
  healthPoints: v.nullish(finite),
  maxHealthPoints: v.nullish(finite),
  temporaryHealthPoints: v.nullish(finite),
});

const sharedBattleSchema = v.object({
  battleId: v.custom<BattleId>((value) => typeof value === 'string' && isBattleId(value)),
  round: finite,
  creatures: v.pipe(v.array(sharedCreatureSchema), v.maxLength(MAX_CREATURES)),
  activeCreatureId: v.nullable(finite),
});

const controlledSpellOrAbilitySchema = v.variant('usedAs', [
  atWillSchema,
  slotSpellSchema,
  limitedUseSchema,
]);

const controlledCreatureSchema = v.object({
  id: finite,
  name,
  aliased: v.optional(v.literal(true)),
  initiative: v.nullish(finite),
  initiativeTieBreaker: v.nullish(finite),
  healthPoints: v.nullish(finite),
  maxHealthPoints: v.nullish(finite),
  temporaryHealthPoints: v.nullish(finite),
  armorClass: v.nullish(finite),
  alive: v.boolean(),
  conditions,
  notes,
  totalSpellSlots: v.nullish(spellSlotsSchema),
  usedSpellSlots: v.nullish(spellSlotsSchema),
  spellsAndAbilities: v.optional(
    v.pipe(v.array(controlledSpellOrAbilitySchema), v.maxLength(MAX_SPELLS_AND_ABILITIES)),
  ),
  srdMonster: v.nullish(id),
  rechargePrompts: v.optional(v.pipe(v.array(finite), v.maxLength(MAX_SPELLS_AND_ABILITIES))),
  reactionUsed: v.optional(v.boolean()),
  shownToPlayers: v.boolean(),
  hitPointsShownToPlayers: v.boolean(),
});

const controllerViewSchema = v.object({
  creatures: v.pipe(v.array(controlledCreatureSchema), v.maxLength(MAX_CREATURES)),
  turn: v.optional(v.object({ round: finite, activeCreatureId: finite })),
});

const dungeonMasterMessageSchema = v.variant('type', [
  v.object({
    type: v.literal('battle'),
    version: v.optional(count(Number.MAX_SAFE_INTEGER)),
    battle: sharedBattleSchema,
    controllers: v.optional(bounded(v.nullable(text(MAX_PART_LENGTH)), MAX_CREATURES)),
  }),
  v.object({ type: v.literal('suspended') }),
  v.object({ type: v.literal('stopped') }),
]);

const relayToPlayerMessageSchema = v.object({ type: v.literal('dungeon-master-away') });

const relayToDungeonMasterMessageSchema = v.object({
  type: v.picklist(['snapshot-request', 'moved']),
});

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Reads text as JSON, then checks it: the value, or null if either fails. */
const reader =
  <S extends v.GenericSchema>(schema: S) =>
  (json: string): v.InferOutput<S> | null => {
    const result = v.safeParse(schema, parse(json));
    return result.success ? result.output : null;
  };

/** A message from the Dungeon Master, once opened. */
export const readDungeonMasterMessage: (json: string) => DungeonMasterMessage | null = reader(
  dungeonMasterMessageSchema,
);

/** A Controller's part, once opened. */
export const readControllerView: (json: string) => ControllerView | null =
  reader(controllerViewSchema);

/** The relay's own message to a Player, the only one sent as text. */
export const readRelayMessage: (json: string) => RelayToPlayerMessage | null = reader(
  relayToPlayerMessageSchema,
);

/** The relay's own message to the Dungeon Master. */
export const readRelayToDungeonMaster: (json: string) => RelayToDungeonMasterMessage | null =
  reader(relayToDungeonMasterMessageSchema);

type Out<S extends v.GenericSchema> = v.InferOutput<S>;

export const messageSchemasMatchTypes: [
  Same<Out<typeof sharedCreatureSchema>, SharedCreature>,
  Same<Out<typeof sharedBattleSchema>, SharedBattle>,
  Same<Out<typeof controlledCreatureSchema>, ControlledCreature>,
  Same<Out<typeof controllerViewSchema>, ControllerView>,
  Same<Out<typeof dungeonMasterMessageSchema>, DungeonMasterMessage>,
  Same<Out<typeof relayToPlayerMessageSchema>, RelayToPlayerMessage>,
  Same<Out<typeof relayToDungeonMasterMessageSchema>, RelayToDungeonMasterMessage>,
] = [true, true, true, true, true, true, true];
