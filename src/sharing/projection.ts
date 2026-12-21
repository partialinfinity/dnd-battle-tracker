// The Shared Battle a Battle is published as, and each Controller's view. It
// runs on the Dungeon Master's device, so hidden Creatures leave it only for
// their own Controller, and Dungeon Master-only fields never leave it.

import { pendingRecharges } from '../state/RechargeManager';
import type { PlayerId } from './playerIdentity';
import type { BattleId } from './battleId';
import type {
  ControlledCreature,
  ControlledSpellOrAbility,
  ControllerView,
  SharedBattle,
  SharedCreature,
} from './protocol';
import type { RechargePrompt, SpellOrAbility } from '../domain/types';

// An Alias is what Players see in place of the name: the name stays here.
type Creature = Omit<SharedCreature, 'shownToPlayers'> &
  Pick<
    ControlledCreature,
    'armorClass' | 'totalSpellSlots' | 'usedSpellSlots' | 'srdMonster' | 'reactionUsed'
  > & {
    spellsAndAbilities?: SpellOrAbility[];
    shownToPlayers?: boolean;
    alias?: string | null;
    controllerId?: string | null;
  };

export type Battle = {
  battleId?: BattleId;
  creatures: Creature[];
  round: number;
  activeCreature?: number | null;
  /** Recharges asking for a roll this turn: only a Controller's own are sent. */
  rechargePrompts?: RechargePrompt[];
};

type Turn = { round: number; activeCreatureId: number | null };

const NO_TURN: Turn = { round: 0, activeCreatureId: null };

// The Creature with the turn, or, while a hidden one has it, the last visible
// Creature before it, going back into earlier rounds if need be.
function visibleTurn({ creatures, round, activeCreature }: Battle): Turn {
  if (creatures.length === 0 || round === 0 || activeCreature == null) return NO_TURN;

  let index = activeCreature;
  let turnRound = round;
  for (let step = 0; step < creatures.length; step += 1) {
    if (creatures[index].shownToPlayers)
      return { round: turnRound, activeCreatureId: creatures[index].id };
    index -= 1;
    if (index < 0) {
      index = creatures.length - 1;
      turnRound -= 1;
      if (turnRound === 0) return NO_TURN;
    }
  }
  return NO_TURN;
}

// Only these fields, by name: a Condition's link is never sent, so nothing
// else held in memory can reach a Player.
const sharedConditions = (conditions: Creature['conditions']) =>
  conditions.map(({ text, appliedAtRound, appliedAtSeconds, id }) => ({
    text,
    appliedAtRound,
    appliedAtSeconds,
    id,
  }));

function projectCreature(creature: Creature): SharedCreature {
  const {
    id,
    name,
    alias,
    initiative,
    initiativeTieBreaker,
    alive,
    conditions,
    notes,
    hitPointsShownToPlayers,
    healthPoints,
    maxHealthPoints,
    temporaryHealthPoints,
  } = creature;
  const projected: SharedCreature = {
    id,
    name: alias || name,
    initiative,
    initiativeTieBreaker,
    alive,
    conditions: sharedConditions(conditions),
    notes,
    shownToPlayers: true,
    hitPointsShownToPlayers,
  };
  if (!hitPointsShownToPlayers) return projected;
  return { ...projected, healthPoints, maxHealthPoints, temporaryHealthPoints };
}

export function projectSharedBattle(battle: Battle): SharedBattle {
  const { round, activeCreatureId } = visibleTurn(battle);
  return {
    battleId: battle.battleId ?? '',
    round,
    creatures: battle.creatures.filter(({ shownToPlayers }) => shownToPlayers).map(projectCreature),
    activeCreatureId,
  };
}

// What a Controller is sent of a Creature's spells and abilities: never a
// Legendary Action, nor, behind an Alias, the SRD monster that would give it away.
function controlledSpellsAndAbilities(
  entries: SpellOrAbility[] | undefined,
  aliased: boolean,
): ControlledSpellOrAbility[] | undefined {
  if (!entries) return undefined;
  const unlinked = <T extends { srdMonster?: string | null }>({ srdMonster, ...rest }: T) =>
    aliased ? rest : { ...rest, srdMonster };
  return entries.flatMap((entry): ControlledSpellOrAbility[] => {
    if (entry.usedAs === 'legendaryAction') return [];
    if (entry.usedAs !== 'limitedUse') return [unlinked(entry)];
    return [{ ...unlinked(entry), spells: entry.spells.map(unlinked) }];
  });
}

// Listed field by field, so nothing the Dungeon Master alone sees (the name
// behind an Alias, the stat block, initiative rolls, Locked, selection,
// Legendary Actions and Legendary Resistance, a Reaction's turn bookkeeping)
// can slip into a part.
function controlledCreature(creature: Creature, battle: Battle): ControlledCreature {
  const {
    id,
    name,
    alias,
    initiative,
    initiativeTieBreaker,
    healthPoints,
    maxHealthPoints,
    temporaryHealthPoints,
    armorClass,
    alive,
    conditions,
    notes,
    totalSpellSlots,
    usedSpellSlots,
    spellsAndAbilities,
    srdMonster,
    reactionUsed,
    shownToPlayers,
    hitPointsShownToPlayers,
  } = creature;
  return {
    id,
    name: alias || name,
    // That it has one, never the name behind it: a Controller can't rename it.
    ...(alias ? { aliased: true as const } : {}),
    initiative,
    initiativeTieBreaker,
    healthPoints,
    maxHealthPoints,
    temporaryHealthPoints,
    armorClass,
    alive,
    conditions: sharedConditions(conditions),
    notes,
    totalSpellSlots,
    usedSpellSlots,
    spellsAndAbilities: controlledSpellsAndAbilities(spellsAndAbilities, !!alias),
    ...(alias ? {} : { srdMonster }),
    ...rechargePromptsOf(battle, creature),
    reactionUsed: !!reactionUsed,
    shownToPlayers: !!shownToPlayers,
    hitPointsShownToPlayers,
  };
}

/** Its Recharges still asking for a roll, by id: sent only while there are some. */
function rechargePromptsOf(battle: Battle, creature: Creature) {
  const ids = pendingRecharges(battle, creature).map(({ id }) => id);
  return ids.length > 0 ? { rechargePrompts: ids } : {};
}

/** Each Controller's view, by Player ID: only Players who Control a Creature. */
export function projectControllerViews(battle: Battle): Record<PlayerId, ControllerView> {
  const { creatures, round, activeCreature } = battle;
  const views: Record<PlayerId, ControllerView> = {};
  for (const creature of creatures) {
    if (!creature.controllerId) continue;
    views[creature.controllerId] ??= { creatures: [] };
    views[creature.controllerId].creatures.push(controlledCreature(creature, battle));
  }
  const active = round > 0 && activeCreature != null ? creatures[activeCreature] : undefined;
  if (active?.controllerId && !active.shownToPlayers) {
    views[active.controllerId].turn = { round, activeCreatureId: active.id };
  }
  return views;
}
