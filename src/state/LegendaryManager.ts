// Legendary Actions and Legendary Resistance (#164, slice 5): the Dungeon
// Master's alone. A Legendary Action costs 1 to 3 from the Creature's pool,
// which refills, with its "once until its next turn" marks cleared, when Next
// turn starts the Creature's turn. Legendary Resistance never refills here.

import { addAnnouncements } from './announcements';
import {
  checkedDescription,
  idCounter,
  isUses,
  nameKey,
  namesUsedAs,
  spellAndAbilityCount,
} from './SpellsAndAbilitiesManager';
import { findCreature, updateCreature } from './creatureUpdates';
import {
  MAX_LIMITED_USES,
  MAX_SPELLS_AND_ABILITIES,
  MAX_SPELL_NAME_LENGTH,
} from '../domain/spellcasting';
import { textWithin } from '../util/text';
import conditionsData from '../domain/conditions';
import type {
  Battle,
  Creature,
  LegendaryAction,
  LegendaryActionChange,
  LegendaryActionDraft,
  SpellOrAbility,
} from '../domain/types';

/** A new Creature's pool, and the pool its first Legendary Action brings. */
export const LEGENDARY_POOL = 3;

const isCost = (cost: unknown): cost is number => isUses(cost, 1, 3);

const isLegendary = (entry: SpellOrAbility): entry is LegendaryAction =>
  entry.usedAs === 'legendaryAction';

/** Whether a Creature has a Legendary Action, so its pool is shown and used. */
export const hasLegendaryActions = ({ spellsAndAbilities }: Pick<Creature, 'spellsAndAbilities'>) =>
  (spellsAndAbilities ?? []).some(isLegendary);

function findAction(state: Battle, creatureId: number, actionId: number) {
  const creature = findCreature(state, creatureId);
  const action = creature?.spellsAndAbilities?.find(
    (entry): entry is LegendaryAction => entry.id === actionId && isLegendary(entry),
  );
  return creature && action ? { creature, action } : null;
}

function withAction(creature: Creature, changed: LegendaryAction): SpellOrAbility[] {
  return (creature.spellsAndAbilities ?? []).map((entry) =>
    entry.id === changed.id ? changed : entry,
  );
}

const unmarked = ({ usedThisTurn: _mark, ...action }: LegendaryAction): LegendaryAction => action;

/**
 * Adds a Legendary Action: a spell, the monster's own action, or homebrew.
 * The first a Creature has brings a pool of 3.
 */
export function addLegendaryAction(
  state: Battle,
  creatureId: number,
  draft: LegendaryActionDraft,
): Battle {
  const creature = findCreature(state, creatureId);
  const { cost, oncePerTurn, srdSpell = null, level = null, srdMonster = null } = draft ?? {};
  const name = textWithin(draft?.name, MAX_SPELL_NAME_LENGTH);
  const description = checkedDescription(draft?.description);
  const links = [srdSpell, srdMonster].every(
    (link) => link === null || textWithin(link, MAX_SPELL_NAME_LENGTH),
  );
  if (!creature || !name || !isCost(cost) || typeof oncePerTurn !== 'boolean') return state;
  if (description === undefined || !links || (level !== null && !isUses(level, 0, 9))) return state;
  const entries = creature.spellsAndAbilities ?? [];
  if (spellAndAbilityCount(entries) >= MAX_SPELLS_AND_ABILITIES) return state;
  if (namesUsedAs(entries, 'legendaryAction').has(nameKey(name))) return state;

  const ids = idCounter(creature.entryIdCount ?? 0);
  const action: LegendaryAction = {
    id: ids.next(),
    name,
    usedAs: 'legendaryAction',
    cost,
    oncePerTurn,
    ...(description ? { description } : {}),
    ...(srdMonster ? { srdMonster } : {}),
    ...(srdSpell || level !== null ? { spell: { srdSpell, level } } : {}),
  };
  const legendaryActions = hasLegendaryActions(creature)
    ? creature.legendaryActions
    : { total: LEGENDARY_POOL, used: 0 };
  return updateCreature(
    state,
    creatureId,
    { spellsAndAbilities: [...entries, action], entryIdCount: ids.count(), legendaryActions },
    `added Legendary Action ${name} to ${creature.name}`,
  );
}

/** A Legendary Action's cost, its once setting, and what was typed about it. */
export function changeLegendaryAction(
  state: Battle,
  creatureId: number,
  actionId: number,
  change: LegendaryActionChange,
): Battle {
  const found = findAction(state, creatureId, actionId);
  const { cost, oncePerTurn } = change ?? {};
  const description =
    change?.description === undefined
      ? (found?.action.description ?? null)
      : checkedDescription(change.description);
  if (!found || !isCost(cost) || typeof oncePerTurn !== 'boolean' || description === undefined) {
    return state;
  }
  const { creature, action } = found;
  const { description: _old, ...plain } = oncePerTurn ? action : unmarked(action);
  const changed: LegendaryAction = {
    ...plain,
    cost,
    oncePerTurn,
    ...(description ? { description } : {}),
  };
  if (JSON.stringify(changed) === JSON.stringify(action)) return state;
  return updateCreature(
    state,
    creatureId,
    { spellsAndAbilities: withAction(creature, changed) },
    `changed ${action.name} on ${creature.name}`,
  );
}

/**
 * Takes a Legendary Action, spending its cost from the pool. A "once until its
 * next turn" action already taken is marked: taking it again undoes the use.
 */
export function takeLegendaryAction(state: Battle, creatureId: number, actionId: number): Battle {
  const found = findAction(state, creatureId, actionId);
  const pool = found?.creature.legendaryActions;
  if (!found || !pool) return state;
  const { creature, action } = found;

  if (action.oncePerTurn && action.usedThisTurn)
    return takeBackLegendaryAction(state, creatureId, actionId);
  if (pool.total - pool.used < action.cost) return state;
  const taken = action.oncePerTurn ? { ...action, usedThisTurn: true } : action;
  // Taking one settles its cue for this turn, even if it's then taken back.
  return settleCue(
    updateCreature(
      state,
      creatureId,
      {
        spellsAndAbilities: withAction(creature, taken),
        legendaryActions: { ...pool, used: pool.used + action.cost },
      },
      `${creature.name} took ${action.name}`,
    ),
    creatureId,
  );
}

/**
 * Takes back a Legendary Action taken once until its next turn: its mark
 * clears and its cost comes back. Nothing happens to one that isn't marked.
 */
export function takeBackLegendaryAction(
  state: Battle,
  creatureId: number,
  actionId: number,
): Battle {
  const found = findAction(state, creatureId, actionId);
  const pool = found?.creature.legendaryActions;
  if (!found || !pool || !found.action.usedThisTurn) return state;
  const { creature, action } = found;
  return updateCreature(
    state,
    creatureId,
    {
      spellsAndAbilities: withAction(creature, unmarked(action)),
      legendaryActions: { ...pool, used: Math.max(pool.used - action.cost, 0) },
    },
    `${creature.name} took back ${action.name}`,
  );
}

function setUses(
  state: Battle,
  creatureId: number,
  counter: 'legendaryActions' | 'legendaryResistance',
  used: number,
  what: string,
): Battle {
  const creature = findCreature(state, creatureId);
  const uses = creature?.[counter];
  if (!creature || !uses || !isUses(used, 0, uses.total) || used === uses.used) return state;
  return updateCreature(
    state,
    creatureId,
    { [counter]: { ...uses, used } },
    `${creature.name} has used ${used} ${what}`,
  );
}

/**
 * How many of the pool's Legendary Actions are spent: a crown tapped. Crowns
 * restored below what the marked actions cost clear their marks, so taking one
 * back can't give its cost back twice.
 */
export function setLegendaryActionsUsed(state: Battle, creatureId: number, used: number): Battle {
  const before = findCreature(state, creatureId)?.legendaryActions?.used ?? 0;
  const set = setUses(state, creatureId, 'legendaryActions', used, 'Legendary Actions');
  // A crown spent by hand is an action used: it settles the cue, as taking one does.
  const next = set !== state && used > before ? settleCue(set, creatureId) : set;
  const creature = findCreature(next, creatureId);
  if (next === state || !creature) return next;
  const marked = (creature.spellsAndAbilities ?? []).filter(
    (entry): entry is LegendaryAction => entry.usedAs === 'legendaryAction' && !!entry.usedThisTurn,
  );
  const markedCost = marked.reduce((sum, { cost }) => sum + cost, 0);
  if (used >= markedCost) return next;
  return {
    ...next,
    creatures: next.creatures.map((c) =>
      c.id === creatureId
        ? {
            ...c,
            spellsAndAbilities: c.spellsAndAbilities?.map((entry) =>
              entry.usedAs === 'legendaryAction' ? unmarked(entry) : entry,
            ),
          }
        : c,
    ),
  };
}

/** How many Legendary Resistances are spent: a shield tapped. */
export const setLegendaryResistanceUsed = (state: Battle, creatureId: number, used: number) =>
  setUses(state, creatureId, 'legendaryResistance', used, 'Legendary Resistance');

function setTotal(
  state: Battle,
  creatureId: number,
  counter: 'legendaryActions' | 'legendaryResistance',
  total: number,
  min: number,
): Battle {
  const creature = findCreature(state, creatureId);
  if (!creature || !isUses(total, min, MAX_LIMITED_USES)) return state;
  const used = Math.min(creature[counter]?.used ?? 0, total);
  const uses = total === 0 ? null : { total, used };
  const what = counter === 'legendaryActions' ? 'Legendary Actions' : 'Legendary Resistance';
  return updateCreature(
    state,
    creatureId,
    { [counter]: uses },
    `${creature.name} has ${total} ${what}`,
  );
}

/** The pool's size, 1 to 9: set in the Legendary row's + panel. */
export const setLegendaryPool = (state: Battle, creatureId: number, total: number) =>
  setTotal(state, creatureId, 'legendaryActions', total, 1);

/** Legendary Resistance, 1 to 9, or 0 for none: set from its row's pencil. */
export const setLegendaryResistance = (state: Battle, creatureId: number, total: number) =>
  setTotal(state, creatureId, 'legendaryResistance', total, 0);

/**
 * A Creature whose turn Next turn starts: its pool full, and its marks clear.
 * Dead, down or incapacitated, it refills all the same.
 */
export function refillLegendary(creature: Creature): Creature {
  if (!hasLegendaryActions(creature)) return creature;
  const pool = creature.legendaryActions;
  return {
    ...creature,
    legendaryActions: pool ? { ...pool, used: 0 } : pool,
    spellsAndAbilities: creature.spellsAndAbilities?.map((entry) =>
      isLegendary(entry) && entry.usedThisTurn ? unmarked(entry) : entry,
    ),
  };
}

/** The conditions under which a Creature gets no cue, though its pool still refills. */
const INCAPACITATING = new Set<string>(
  (['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'] as const).map(
    (name) => conditionsData[name].text,
  ),
);

/** The Dungeon Master's cues this turn: whose turn it is, and the Creatures cued. */
export type LegendaryCue = { turnOf: string; creatureIds: number[] };

function settleCue(state: Battle, creatureId: number): Battle {
  const settled = state.legendaryCuesSettled ?? [];
  if (state.round === 0 || settled.includes(creatureId)) return state;
  return { ...state, legendaryCuesSettled: [...settled, creatureId] };
}

/** Whether a Creature can take a Legendary Action at the end of another's turn. */
function canTakeLegendaryAction(creature: Creature) {
  const pool = creature.legendaryActions;
  if (!pool || !creature.alive || creature.healthPoints === 0) return false;
  if (creature.conditions.some(({ text }) => INCAPACITATING.has(text))) return false;
  return (creature.spellsAndAbilities ?? []).some(
    (entry) =>
      isLegendary(entry) &&
      !(entry.oncePerTurn && entry.usedThisTurn) &&
      pool.total - pool.used >= entry.cost,
  );
}

/**
 * The Creatures with a Legendary Action cue, in initiative order: while the
 * Battle has started and it is another Creature's turn, each that can act and
 * hasn't taken a Legendary Action or pressed Skip this turn.
 */
export function legendaryCues(
  battle: Pick<Battle, 'creatures' | 'round' | 'activeCreature' | 'legendaryCuesSettled'>,
): Creature[] {
  if (battle.round === 0 || battle.activeCreature === null || battle.activeCreature === undefined) {
    return [];
  }
  const active = battle.creatures[battle.activeCreature];
  const settled = new Set(battle.legendaryCuesSettled ?? []);
  return battle.creatures.filter(
    (creature) =>
      creature !== active && !settled.has(creature.id) && canTakeLegendaryAction(creature),
  );
}

/** Skip: no Legendary Action from this Creature this turn, so its cue goes. */
export function skipLegendaryCue(state: Battle, creatureId: number): Battle {
  if (!legendaryCues(state).some(({ id }) => id === creatureId)) return state;
  const creature = findCreature(state, creatureId)!;
  return {
    ...settleCue(state, creatureId),
    ariaAnnouncements: addAnnouncements(
      state.ariaAnnouncements,
      `${creature.name} skips its Legendary Action`,
    ),
  };
}

/** The cues settled this turn go when the turn moves. */
export function forgetSettledCues<T extends Pick<Battle, 'legendaryCuesSettled'>>(
  state: T,
): Omit<T, 'legendaryCuesSettled'> {
  const { legendaryCuesSettled: _ended, ...rest } = state;
  return rest;
}
