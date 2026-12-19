// Recharge prompts (#164, Turn order): when Next turn starts a Creature's
// turn, each spent Recharge it has asks for a d6 roll. A prompt belongs to
// that turn: it goes when the turn moves, and is saved with the Battle, so a
// pending one comes back after a reload and an answered one doesn't.

import { findCreature, updateCreature } from './SpellsAndAbilitiesManager';
import type { Battle, Creature, Limit, LimitedUse, RechargePrompt } from '../domain/types';

/** The lowest d6 roll that restores a Recharge: its "5" in "Recharge 5–6". */
export const rechargeFrom = (limit: Limit) => (limit.type === 'recharge' ? limit.from : 6);

/** Whether a d6 roll restores a Recharge with this limit. */
export const isRecharged = (limit: Limit, roll: number) => roll >= rechargeFrom(limit);

/** The Battle with no Recharge prompts: they belong to the turn that is ending. */
export function forgetRechargePrompts<T extends Pick<Battle, 'rechargePrompts'>>(
  state: T,
): Omit<T, 'rechargePrompts'> {
  const { rechargePrompts: _ended, ...rest } = state;
  return rest;
}

const isSpentRecharge = (entry: unknown): entry is LimitedUse => {
  const limited = entry as LimitedUse;
  return limited.usedAs === 'limitedUse' && limited.limit.type === 'recharge' && limited.used > 0;
};

/** Dead, or down at 0 hit points: no prompt. Otherwise, conditions or not, it prompts. */
const isOut = ({ alive, healthPoints }: Creature) => !alive || healthPoints === 0;

/** The prompts for a Creature whose turn starts: one per spent Recharge. */
export function rechargePromptsFor(creature: Creature | undefined): RechargePrompt[] {
  if (!creature || isOut(creature)) return [];
  return (creature.spellsAndAbilities ?? [])
    .filter(isSpentRecharge)
    .map(({ id }) => ({ creatureId: creature.id, limitedUseId: id }));
}

/** A Creature's Recharges waiting on a roll: prompted this turn, and still spent. */
export function pendingRecharges(
  battle: Pick<Battle, 'rechargePrompts'>,
  creature: Pick<Creature, 'id' | 'spellsAndAbilities'>,
): LimitedUse[] {
  const prompted = new Set(
    (battle.rechargePrompts ?? [])
      .filter(({ creatureId }) => creatureId === creature.id)
      .map(({ limitedUseId }) => limitedUseId),
  );
  return (creature.spellsAndAbilities ?? []).filter(
    (entry): entry is LimitedUse => isSpentRecharge(entry) && prompted.has(entry.id),
  );
}

const isD6 = (roll: unknown): roll is number =>
  typeof roll === 'number' && Number.isInteger(roll) && roll >= 1 && roll <= 6;

/**
 * Answers a Recharge prompt: a d6 roll restores it on its number or more, and
 * null (Not now) rolls nothing. Either way the prompt goes. The first answer
 * settles it: a prompt already answered, or a roll that isn't 1 to 6, does nothing.
 */
export function answerRecharge(
  state: Battle,
  creatureId: number,
  limitedUseId: number,
  roll: number | null,
): Battle {
  const creature = findCreature(state, creatureId);
  const pending =
    creature && pendingRecharges(state, creature).find(({ id }) => id === limitedUseId);
  if (!creature || !pending || (roll !== null && !isD6(roll))) return state;
  const rechargePrompts = (state.rechargePrompts ?? []).filter(
    (prompt) => prompt.creatureId !== creatureId || prompt.limitedUseId !== limitedUseId,
  );
  if (roll === null) return { ...state, rechargePrompts };

  const recharged = isRecharged(pending.limit, roll);
  const spellsAndAbilities = (creature.spellsAndAbilities ?? []).map((entry) =>
    recharged && entry.id === limitedUseId ? { ...entry, used: 0 } : entry,
  );
  const announcement = recharged
    ? `${pending.name} recharged on a ${roll}`
    : `${pending.name} not recharged: rolled ${roll}`;
  return {
    ...updateCreature(state, creatureId, { spellsAndAbilities }, announcement),
    rechargePrompts,
  };
}
