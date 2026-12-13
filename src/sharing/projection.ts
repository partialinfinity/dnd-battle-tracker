// The Shared Battle a Battle is published as. It runs on the Dungeon Master's
// device, so hidden Creatures and Dungeon Master-only fields never leave it.

import type { BattleId } from './battleId';
import type { SharedBattle, SharedCreature } from './protocol';

// An Alias is what Players see in place of the name: the name stays here.
type Creature = Omit<SharedCreature, 'shownToPlayers'> & {
  shownToPlayers?: boolean;
  alias?: string | null;
};

export type Battle = {
  battleId?: BattleId;
  creatures: Creature[];
  round: number;
  activeCreature?: number | null;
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
    conditions,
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
