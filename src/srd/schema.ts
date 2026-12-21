// The SRD types as the cache keeps them (ADR 0009). What `cache.ts` reads back
// from localStorage passes these before it is used, and a value is only ever
// written once it passes them too. Each is checked against its type in
// types.ts, so the two can't drift apart.

import * as v from 'valibot';
import type { Same } from '../domain/battleSchema';
import type {
  MonsterAbility,
  MonsterLegendaryAction,
  MonsterSpell,
  MonsterStats,
  MonsterSummary,
  SpellsPerDay,
  SpellSummary,
  SpellText,
} from './types';

const finite = v.pipe(v.number(), v.finite());
const uses = v.pipe(v.number(), v.integer(), v.minValue(1));
const level = v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0)));

const monsterSummarySchema = v.object({ id: v.string(), name: v.string() });
const spellSummarySchema = v.object({ id: v.string(), name: v.string(), level });

const monsterSpellSchema = v.object({
  name: v.string(),
  srdSpell: v.nullable(v.string()),
  level,
});

const spellsPerDaySchema = v.object({
  name: v.string(),
  times: uses,
  spells: v.array(monsterSpellSchema),
  reaction: v.optional(v.boolean()),
});

const monsterAbilitySchema = v.object({
  name: v.string(),
  limit: v.variant('type', [
    v.object({ type: v.literal('perDay') }),
    v.object({ type: v.literal('perRest') }),
    v.object({
      type: v.literal('recharge'),
      from: v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(6)),
    }),
  ]),
  total: uses,
  description: v.string(),
  reaction: v.optional(v.boolean()),
});

const monsterLegendaryActionSchema = v.object({
  name: v.string(),
  description: v.string(),
  oncePerTurn: v.boolean(),
});

const monsterStatsSchema = v.object({
  id: v.string(),
  name: v.string(),
  hitPoints: v.nullable(finite),
  hitPointsRoll: v.nullable(v.string()),
  armorClass: v.nullable(finite),
  initiativeModifier: v.nullable(finite),
  spellsPerDay: v.array(spellsPerDaySchema),
  atWill: v.array(monsterSpellSchema),
  spellNotes: v.record(v.string(), v.string()),
  abilities: v.array(monsterAbilitySchema),
  legendaryActions: v.array(monsterLegendaryActionSchema),
  legendaryResistance: v.nullable(uses),
});

const spellTextSchema = v.object({
  id: v.string(),
  name: v.string(),
  level,
  school: v.nullable(v.string()),
  castingTime: v.nullable(v.string()),
  reaction: v.boolean(),
  range: v.nullable(v.string()),
  components: v.nullable(v.string()),
  duration: v.nullable(v.string()),
  concentration: v.boolean(),
  ritual: v.boolean(),
  description: v.string(),
  higherLevel: v.nullable(v.string()),
});

export const monsterListSchema = v.array(monsterSummarySchema);
export const spellListSchema = v.array(spellSummarySchema);
export { monsterStatsSchema, spellTextSchema };

type Out<S extends v.GenericSchema> = v.InferOutput<S>;

export const srdSchemasMatchTypes: [
  Same<Out<typeof monsterSummarySchema>, MonsterSummary>,
  Same<Out<typeof spellSummarySchema>, SpellSummary>,
  Same<Out<typeof monsterSpellSchema>, MonsterSpell>,
  Same<Out<typeof spellsPerDaySchema>, SpellsPerDay>,
  Same<Out<typeof monsterAbilitySchema>, MonsterAbility>,
  Same<Out<typeof monsterLegendaryActionSchema>, MonsterLegendaryAction>,
  Same<Out<typeof monsterStatsSchema>, MonsterStats>,
  Same<Out<typeof spellTextSchema>, SpellText>,
] = [true, true, true, true, true, true, true, true];
