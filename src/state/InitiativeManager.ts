import { addAnnouncements } from './announcements';
import Creatures from '../domain/creatures';
import { forgetReleases } from './ControlManager';
import { forgetRemovals } from './SpellsAndAbilitiesManager';
import { forgetRechargePrompts, rechargePromptsFor } from './RechargeManager';
import { forgetSettledCues, refillLegendary } from './LegendaryManager';
import { restoreReaction, unrestoreReaction } from './ReactionManager';
import Encounter from '../domain/Encounter';
import MissingInitiativeError from '../domain/MissingInitiativeError';
import type CreatureModel from '../domain/creature';
import type { Battle, Creature } from '../domain/types';

function findCreatureIndex(creatures: Creature[], creature: Creature | undefined) {
  return creatures.findIndex(({ id }) => creature?.id === id);
}

function sortCreatures(creatures: Creature[]) {
  return creatures.sort((creatureA, creatureB) => {
    const initiativeA = creatureA.initiative ?? 0;
    const initiativeB = creatureB.initiative ?? 0;

    if (initiativeA === initiativeB) {
      const tieBreakerA = creatureA.initiativeTieBreaker || 0;
      const tieBreakerB = creatureB.initiativeTieBreaker || 0;
      return tieBreakerB - tieBreakerA;
    }

    return initiativeB - initiativeA;
  });
}

export function sortByInitiative(
  creatures: Creature[],
  activeCreature: number | null | undefined,
  round: number,
): [Creature[], number | null | undefined] {
  const initialActiveCreature = activeCreature == null ? undefined : creatures[activeCreature];
  const sortedCreatures = sortCreatures(creatures);
  const currentlyActiveCreature =
    round > 0 ? findCreatureIndex(sortedCreatures, initialActiveCreature) : activeCreature;
  return [sortedCreatures, currentlyActiveCreature];
}

function getNextTurnAnnouncement(state: Battle, activeCreature: CreatureModel | null) {
  if (!activeCreature) return state.ariaAnnouncements;

  const { name, alive } = activeCreature;
  let ariaAnnouncement = `its ${name}'s go`;

  if (!alive) {
    ariaAnnouncement = `${ariaAnnouncement}. ${name} is dead/unconscious`;
  }
  return addAnnouncements(state.ariaAnnouncements, [ariaAnnouncement]);
}

export function nextInitiative(state: Battle): Battle {
  const {
    creatures: originalCreatures,
    round: originalRound,
    turn: originalTurn,
    turns: originalTurns,
  } = state;

  const encounter = new Encounter(
    new Creatures(originalCreatures),
    originalRound,
    originalTurn ?? null,
    originalTurns ?? [],
  );

  try {
    const { creatures, round, turn, turns } = encounter.nextTurn();

    const activeCreature = creatures.get(turn);
    const activeCreatureIndex = creatures.getIndex(turn);
    // Its turn starts: its Legendary Action pool refills, its marks clear and its Reaction comes back.
    // As the Battle starts, every Creature that hasn't had a turn starts full.
    const serialized = creatures
      .serialize()
      .map((creature) =>
        creature.id === turn || originalRound === 0 ? refillLegendary(creature) : creature,
      )
      .map((creature) => (creature.id === turn ? restoreReaction(creature, round) : creature));
    // Its turn starts: each spent Recharge asks for a roll, and last turn's prompts go.
    const prompts = rechargePromptsFor(serialized.find(({ id }) => id === turn));
    const rest = forgetSettledCues(forgetRechargePrompts(forgetRemovals(forgetReleases(state))));

    return {
      // A release is seen this turn or not at all, and a removal undone this turn or never.
      ...rest,
      ...(prompts.length > 0 ? { rechargePrompts: prompts } : {}),
      creatures: serialized,
      round,
      activeCreature: activeCreatureIndex,
      focusedCreature: activeCreatureIndex,
      ariaAnnouncements: getNextTurnAnnouncement(state, activeCreature),
      errors: [],
      turn,
      turns,
    };
  } catch (e) {
    // The Battle Toolbar focuses the first Creature missing initiative instead.
    if (e instanceof MissingInitiativeError) return state;
    throw e;
  }
}

/**
 * Steps back to the previous Creature's turn, for a Next turn pressed by
 * mistake. Only the Active Creature and the round move; from the first turn
 * of round 1 the battle goes back to not started.
 */
export function previousInitiative(state: Battle): Battle {
  const encounter = new Encounter(
    new Creatures(state.creatures),
    state.round,
    state.turn ?? null,
    state.turns ?? [],
  );
  const previous = encounter.previousTurn();
  if (previous === encounter) return state;

  const { creatures, round, turn, turns } = previous;
  const activeCreature = creatures.get(turn);
  const activeCreatureIndex = creatures.getIndex(turn);
  const announcement = activeCreature
    ? `back to ${activeCreature.name}'s go`
    : 'battle not started';

  // Back starts no turn: prompts go with the turn they belonged to, and a Reaction it gave back is used again.
  const rest = forgetSettledCues(forgetRechargePrompts(forgetRemovals(state)));
  return {
    ...rest,
    creatures: creatures
      .serialize()
      .map((creature) =>
        creature.id === state.turn ? unrestoreReaction(creature, state.round) : creature,
      ),
    round,
    activeCreature: activeCreatureIndex,
    focusedCreature: activeCreatureIndex ?? undefined,
    ariaAnnouncements: addAnnouncements(state.ariaAnnouncements, announcement),
    errors: [],
    turn,
    turns,
  };
}

export function getInitiative(state: Battle): [number, string, number | null] {
  const { creatures, round, activeCreature } = state;
  if (creatures.length === 0 || round === 0) {
    return [0, '', null];
  }

  // Once the battle has started, a Creature is always active.
  const { name, id } = creatures[activeCreature as number];

  return [round, name, id];
}
