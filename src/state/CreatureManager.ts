import { addAnnouncements } from './announcements';
import { MAX_CREATURE_NAME_LENGTH, MAX_NOTES, MAX_NOTE_LENGTH } from '../domain/limits';
import getSecondsElapsed from './TimeManager';
import { addCondition, removeCondition } from './ConditionsManager';
import { monsterSearchUrl } from '../client/dndBeyond';
import { idCounter, levelHasSlotSpells, reactionFlag } from './SpellsAndAbilitiesManager';
import { LEGENDARY_POOL } from './LegendaryManager';
import {
  isSpellLevel,
  maxSpellSlots,
  MAX_LIMITED_USES,
  SPELL_LEVELS,
} from '../domain/spellcasting';
import conditionsData from '../domain/conditions';
import Creatures from '../domain/creatures';
import { keptRoll } from '../domain/dice';
import type DomainCreature from '../domain/creature';
import type { MonsterStats } from '../srd';
import type {
  Battle,
  Creature,
  DiceRoll,
  LegendaryAction,
  LimitedUse,
  Note,
  SpellOrAbility,
} from '../domain/types';

/** What the create creature form gives for one Creature. */
export type CreatureStats = {
  name: string;
  /** What Players see in place of the name. */
  alias?: string | null;
  number?: number;
  initiative: DiceRoll;
  healthPoints: number | null;
  armorClass?: number | string | null;
  stats?: MonsterStats | null;
};

// Callers pass the id of a Creature in the Battle.
function findCreature(creatures: Creature[], creatureId: number) {
  return creatures.find(({ id }) => creatureId === id) as Creature;
}

function updateAnnouncements(
  state: Battle,
  creatureNames: string[],
  announcement: string,
  possessive = false,
) {
  const others = creatureNames.length - 1;
  const othersAnnouncement = others > 0 ? ` and ${others} others` : '';
  const possessiveMod = possessive ? "'s" : '';
  const othersPossessiveMod = others && possessive ? "'" : '';
  const ariaAnnouncement = `${creatureNames[0]}${possessiveMod}${othersAnnouncement}${othersPossessiveMod} ${announcement}`;
  return addAnnouncements(state.ariaAnnouncements, ariaAnnouncement);
}

function updateCreature(
  state: Battle,
  id: number,
  updates: Partial<Creature>,
  announcement?: string,
): Battle {
  const newCreatures = [...state.creatures];
  const creatureIndex = newCreatures.findIndex((creature) => creature.id === id);
  const existingCreature = newCreatures[creatureIndex];
  newCreatures[creatureIndex] = { ...existingCreature, ...updates };

  const ariaAnnouncement = announcement ? [announcement] : [];
  const ariaAnnouncements = addAnnouncements(state.ariaAnnouncements, ariaAnnouncement);

  return { ...state, creatures: newCreatures, ariaAnnouncements };
}

/** Sets what Players see in place of the name; nothing clears it. */
export function setAlias(state: Battle, creatureId: number, alias: string): Battle {
  const creature = findCreature(state.creatures, creatureId);
  const trimmed = alias.trim() || null;
  const said = trimmed ?? 'cleared';
  return updateCreature(
    state,
    creatureId,
    { alias: trimmed },
    `${creature.name}'s alias is ${said}`,
  );
}

export function toggleSelect(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreature(creatureId, (creature) =>
    creature.toggleSelect(),
  );
  const updatedCreatureIndex = creatures.getIndex(creatureId);
  const selectedCreatureCount = creatures.countSelected();
  const focusedCreature = selectedCreatureCount > 0 ? updatedCreatureIndex : undefined;
  const updatedCreature = creatures.list[updatedCreatureIndex as number];
  const description = updatedCreature.selected ? 'selected' : 'unselected';
  const ariaAnnouncements = updateAnnouncements(state, [updatedCreature.name], description);
  return {
    ...state,
    creatures: creatures.serialize(),
    ariaAnnouncements,
    focusedCreature,
  };
}

export function killCreature(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreatureAndSelected(
    creatureId,
    (creature) => creature.kill(state.round),
  );
  const updatedCreatures = creatures.getAndSelected(creatureId);
  const creatureNames = updatedCreatures.map((creature) => creature.name);
  const ariaAnnouncements = updateAnnouncements(state, creatureNames, 'killed/made unconscious');
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

export function stabilizeCreature(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreatureAndSelected(
    creatureId,
    (creature) => creature.stabilize(),
  );
  const updatedCreatures = creatures.getAndSelected(creatureId);
  const creatureNames = updatedCreatures.map((creature) => creature.name);
  const ariaAnnouncements = updateAnnouncements(state, creatureNames, 'stabilized');
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

// One Creature alone: never the Dungeon Master's selection, which it leaves as it is.
function updateOneCreature(
  state: Battle,
  creatureId: number,
  update: (creature: DomainCreature) => DomainCreature,
  announcement: string,
): Battle {
  const creatures = new Creatures(state.creatures).updateCreature(creatureId, update);
  const { name } = findCreature(state.creatures, creatureId);
  const ariaAnnouncements = updateAnnouncements(state, [name], announcement);
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

/** Downs one Creature, as a Controller does: never the selection. */
export function downOneCreature(state: Battle, creatureId: number): Battle {
  return updateOneCreature(
    state,
    creatureId,
    (creature) => creature.kill(state.round),
    'killed/made unconscious',
  );
}

/** Stabilizes one Creature, as a Controller does: never the selection. */
export function stabilizeOneCreature(state: Battle, creatureId: number): Battle {
  return updateOneCreature(state, creatureId, (creature) => creature.stabilize(), 'stabilized');
}

/** Renames a Creature, trimmed: never blank, nor longer than MAX_CREATURE_NAME_LENGTH. */
export function renameCreature(state: Battle, creatureId: number, name: string): Battle {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > MAX_CREATURE_NAME_LENGTH) return state;
  const creature = findCreature(state.creatures, creatureId);
  return updateCreature(
    state,
    creatureId,
    { name: trimmed },
    `${creature.name} is now called ${trimmed}`,
  );
}

export function damageCreature(state: Battle, creatureId: number, damage: number): Battle {
  if (damage < 0) {
    return state;
  }

  const creature = findCreature(state.creatures, creatureId);
  // Arithmetic below coerces absent hit points as JavaScript always has.
  let healthPoints = creature.healthPoints as number;
  let temporaryHealthPoints = creature.temporaryHealthPoints as number | null;

  if (!healthPoints && !temporaryHealthPoints) {
    return state;
  }

  let remainingDamage = damage;
  if (temporaryHealthPoints !== null) {
    temporaryHealthPoints -= damage;
    remainingDamage = 0;
    if (temporaryHealthPoints < 0) {
      remainingDamage = Math.abs(temporaryHealthPoints);
      temporaryHealthPoints = 0;
    }
  }

  healthPoints -= remainingDamage;
  let { alive, conditions } = creature;
  if (healthPoints <= 0) {
    healthPoints = 0;
    alive = false;
    conditions = addCondition(conditionsData.Unconscious.text, creature, state.round);
  }

  const temporaryHealthPointsAnnouncement =
    temporaryHealthPoints !== null
      ? `${creature.name}'s temporary health is ${temporaryHealthPoints}. `
      : '';
  const ariaAnnouncement = `damaged ${creature.name} by ${damage}. ${temporaryHealthPointsAnnouncement}${creature.name}'s health is ${healthPoints}`;
  return updateCreature(
    state,
    creatureId,
    {
      alive,
      healthPoints,
      temporaryHealthPoints,
      conditions,
    },
    ariaAnnouncement,
  );
}

export function healCreature(state: Battle, creatureId: number, health: number): Battle {
  if (health < 0) {
    return state;
  }

  const creature = findCreature(state.creatures, creatureId);

  if (creature.healthPoints === undefined) {
    return state;
  }

  let healthPoints = (creature.healthPoints as number) + health;
  const maxHealthPoints = creature.maxHealthPoints as number;
  if (healthPoints > maxHealthPoints) {
    healthPoints = maxHealthPoints;
  }

  let { alive, conditions } = creature;
  if (creature.healthPoints === 0 && healthPoints > 0) {
    alive = true;
    conditions = removeCondition(conditionsData.Unconscious.text, creature);
  }

  const ariaAnnouncement = `healed ${creature.name} by ${health}. ${creature.name}'s health is ${healthPoints}`;
  return updateCreature(state, creatureId, { alive, healthPoints, conditions }, ariaAnnouncement);
}

export function getRawName(name: string) {
  return name.replace(/[0-9]|#/g, '').trim();
}

// Each limit on an SRD monster's casting is one per-day Limited Use, holding
// the spells that share it, each linked to its monster for its notes. Its
// limited abilities are Limited Uses with no spells, linked to the monster
// for their text. What its Reactions section holds uses a Reaction (#224).
function prefilledSpells(stats: MonsterStats | null | undefined) {
  const ids = idCounter(0);
  const nextId = ids.next;
  const srdMonster = stats?.id ?? null;
  const limited = (stats?.spellsPerDay ?? []).map(
    ({ name, times, spells, reaction }): LimitedUse => ({
      spells: spells.map((spell) => ({ id: nextId(), ...spell, srdMonster })),
      id: nextId(),
      name,
      usedAs: 'limitedUse',
      limit: { type: 'perDay' },
      total: Math.min(times, MAX_LIMITED_USES),
      used: 0,
      srdMonster,
      ...reactionFlag(reaction),
    }),
  );
  const abilities = (stats?.abilities ?? []).map(
    ({ name, limit, total, reaction }): LimitedUse => ({
      id: nextId(),
      name,
      usedAs: 'limitedUse',
      limit,
      total: limit.type === 'recharge' ? 1 : Math.min(total, MAX_LIMITED_USES),
      used: 0,
      spells: [],
      srdMonster,
      ...reactionFlag(reaction),
    }),
  );
  const atWill = (stats?.atWill ?? []).map((spell): SpellOrAbility => ({
    id: nextId(),
    ...spell,
    usedAs: 'atWill',
    srdMonster,
  }));
  // Legendary Actions cost 1 (the SRD gives no costs), from a pool of 3; Legendary
  // Resistance is out of lair (#164).
  const legendary = (stats?.legendaryActions ?? []).map(
    ({ name, oncePerTurn }): LegendaryAction => ({
      id: nextId(),
      name,
      usedAs: 'legendaryAction',
      cost: 1,
      oncePerTurn,
      srdMonster,
    }),
  );
  const resistance = stats?.legendaryResistance ?? 0;
  return {
    spellsAndAbilities: [...limited, ...abilities, ...atWill, ...legendary],
    entryIdCount: ids.count(),
    ...(legendary.length > 0 ? { legendaryActions: { total: LEGENDARY_POOL, used: 0 } } : {}),
    ...(resistance > 0
      ? { legendaryResistance: { total: Math.min(resistance, MAX_LIMITED_USES), used: 0 } }
      : {}),
  };
}

export function createCreature(
  creatureId: number,
  { name, alias, number, initiative, healthPoints, armorClass, stats }: CreatureStats,
): Creature {
  // A numbered name is cut short to fit, so a group never passes the name limit.
  const numbered = (text: string) => {
    if (!number) return text;
    const suffix = ` #${number}`;
    return `${text.slice(0, MAX_CREATURE_NAME_LENGTH - suffix.length).trimEnd()}${suffix}`;
  };
  const groupedName = numbered(name);
  const trimmedAlias = alias?.trim();
  const statBlock = stats ? monsterSearchUrl(stats.name) : null;
  const hp = healthPoints === null || healthPoints > 0 ? healthPoints : 1;

  return {
    name: groupedName,
    alias: trimmedAlias ? numbered(trimmedAlias) : null,
    // The form only creates a Creature from a valid roll.
    initiative: initiative.result as number | null,
    initiativeRoll: keptRoll(initiative),
    initiativeTieBreaker: null,
    initiativeModifier: stats?.initiativeModifier ?? null,
    healthPoints: hp,
    maxHealthPoints: hp,
    armorClass: (armorClass as number) || null,
    temporaryHealthPoints: null,
    id: creatureId,
    alive: true,
    conditions: [],
    notes: [],
    locked: false,
    shownToPlayers: true,
    hitPointsShownToPlayers: true,
    statBlock,
    totalSpellSlots: null,
    usedSpellSlots: null,
    ...prefilledSpells(stats),
    srdMonster: stats?.id ?? null,
    selected: false,
  };
}

export function addNoteToCreature(
  state: Battle,
  creatureId: number,
  text: string,
  isCondition: boolean,
): Battle {
  const creature = findCreature(state.creatures, creatureId);

  if (isCondition) {
    const ariaAnnouncement = `${text} condition added to ${creature.name}`;
    const conditions = addCondition(text, creature, state.round);
    return updateCreature(state, creatureId, { conditions }, ariaAnnouncement);
  }

  // As the notes field takes it: never past the limits a Battle is checked against.
  if (text.length > MAX_NOTE_LENGTH || creature.notes.length >= MAX_NOTES) return state;
  const noteIds = creature.notes.map(({ id }) => id);
  const largestId = noteIds.sort((id1, id2) => id2 - id1)[0];
  const nextId = largestId === undefined ? 0 : largestId + 1;

  const note = {
    text,
    appliedAtRound: state.round,
    appliedAtSeconds: getSecondsElapsed(state.round),
    id: nextId,
  };
  const notes = [...creature.notes, note];
  const ariaAnnouncement = `note added to ${creature.name}`;
  return updateCreature(state, creatureId, { notes }, ariaAnnouncement);
}

export function updateNoteForCreature(
  state: Battle,
  creatureId: number,
  noteId: number,
  text: string,
): Battle {
  const creature = findCreature(state.creatures, creatureId);
  if (!creature) return state;
  const existingNote = creature.notes.find(({ id }) => id === noteId);
  if (!existingNote || text.length > MAX_NOTE_LENGTH) return state;
  const newNote = {
    ...existingNote,
    text,
  };
  const notes = creature.notes.map((note) => {
    if (note.id === noteId) return newNote;
    return note;
  });
  const ariaAnnouncement = `note updated for ${creature.name}`;
  return updateCreature(state, creatureId, { notes }, ariaAnnouncement);
}

export function removeNoteFromCreature(
  state: Battle,
  creatureId: number,
  // A condition is found by its text, a note by its id.
  note: { text: string; id?: Note['id'] | string },
  isCondition: boolean,
): Battle {
  const creature = findCreature(state.creatures, creatureId);

  if (isCondition) {
    const conditions = removeCondition(note.text, creature);
    const ariaAnnouncement = `${note.text} condition removed from ${creature.name}`;
    return updateCreature(state, creatureId, { conditions }, ariaAnnouncement);
  }

  const notes = creature.notes.filter(({ id }) => id !== note.id);
  const ariaAnnouncement = `note removed from ${creature.name}`;
  return updateCreature(state, creatureId, { notes }, ariaAnnouncement);
}

export function addHitPointsToCreature(
  state: Battle,
  creatureId: number,
  hitPoints: number,
): Battle {
  if (hitPoints <= 0) {
    return state;
  }

  const creature = findCreature(state.creatures, creatureId);
  const { alive, name } = creature;
  const healthPoints = creature.healthPoints as number;
  const maxHealthPoints = creature.maxHealthPoints as number;

  let newHitPoints;

  if (!alive) {
    newHitPoints = 0;
  } else if (hitPoints > maxHealthPoints) {
    const difference = hitPoints - maxHealthPoints;
    newHitPoints = healthPoints + difference;
  } else if (hitPoints > healthPoints) {
    newHitPoints = healthPoints;
  } else {
    newHitPoints = hitPoints;
  }

  const ariaAnnouncement = `${name}'s hp is ${newHitPoints}, max hp is ${hitPoints}`;
  return updateCreature(
    state,
    creatureId,
    { healthPoints: newHitPoints, maxHealthPoints: hitPoints },
    ariaAnnouncement,
  );
}

export function addArmorClassToCreature(state: Battle, creatureId: number, ac: number): Battle {
  if (ac < 0) {
    return state;
  }

  const creature = findCreature(state.creatures, creatureId);
  const ariaAnnouncement = `${creature.name}'s AC is ${ac}`;
  return updateCreature(state, creatureId, { armorClass: ac }, ariaAnnouncement);
}

export function addTemporaryHealthToCreature(
  state: Battle,
  creatureId: number,
  health: number,
): Battle {
  if (health < 0) {
    return state;
  }

  const creature = findCreature(state.creatures, creatureId);
  const ariaAnnouncement = `${creature.name} has ${health} temporary health points`;
  return updateCreature(state, creatureId, { temporaryHealthPoints: health }, ariaAnnouncement);
}

export function addInitiativeToCreature(
  state: Battle,
  creatureId: number,
  initiative: number,
): Battle {
  const { creatures, activeCreature } = state;
  const creature = findCreature(creatures, creatureId);
  const activeCreatureId = creatures[activeCreature as number]?.id;
  if (creature.id === activeCreatureId) return state;
  const ariaAnnouncement = `${creature.name}'s initiative is ${initiative}`;
  return updateCreature(state, creatureId, { initiative, initiativeRoll: null }, ariaAnnouncement);
}

export function lockCreature(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreatureAndSelected(
    creatureId,
    (creature) => creature.lock(),
  );
  const updatedCreatures = creatures.getAndSelected(creatureId);
  const creatureNames = updatedCreatures.map((creature) => creature.name);
  const ariaAnnouncements = updateAnnouncements(state, creatureNames, 'locked');
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

export function unlockCreature(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreatureAndSelected(
    creatureId,
    (creature) => creature.unlock(),
  );
  const updatedCreatures = creatures.getAndSelected(creatureId);
  const creatureNames = updatedCreatures.map((creature) => creature.name);
  const ariaAnnouncements = updateAnnouncements(state, creatureNames, 'unlocked');
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

export function showCreature(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreatureAndSelected(
    creatureId,
    (creature) => creature.show(),
  );
  const updatedCreatures = creatures.getAndSelected(creatureId);
  const creatureNames = updatedCreatures.map((creature) => creature.name);
  const ariaAnnouncements = updateAnnouncements(state, creatureNames, 'shown to Players');
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

export function hideCreature(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreatureAndSelected(
    creatureId,
    (creature) => creature.hide(),
  );
  const updatedCreatures = creatures.getAndSelected(creatureId);
  const creatureNames = updatedCreatures.map((creature) => creature.name);
  const ariaAnnouncements = updateAnnouncements(state, creatureNames, 'hidden from Players');
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

export function showCreatureHitPoints(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreatureAndSelected(
    creatureId,
    (creature) => creature.showHitPoints(),
  );
  const updatedCreatures = creatures.getAndSelected(creatureId);
  const creatureNames = updatedCreatures.map((creature) => creature.name);
  const ariaAnnouncements = updateAnnouncements(
    state,
    creatureNames,
    'hit points are shown to Players',
    true,
  );
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

export function hideCreatureHitPoints(state: Battle, creatureId: number): Battle {
  const creatures = new Creatures(state.creatures).updateCreatureAndSelected(
    creatureId,
    (creature) => creature.hideHitPoints(),
  );
  const updatedCreatures = creatures.getAndSelected(creatureId);
  const creatureNames = updatedCreatures.map((creature) => creature.name);
  const ariaAnnouncements = updateAnnouncements(
    state,
    creatureNames,
    'hit points are hidden from Players',
    true,
  );
  return { ...state, creatures: creatures.serialize(), ariaAnnouncements };
}

export function resetCreature(id: number, creature: Creature): Creature {
  const notes = creature.notes.map((note) => ({ ...note, appliedAtRound: 0, appliedAtSeconds: 0 }));
  const conditions = creature.conditions.map((condition) => ({
    ...condition,
    appliedAtRound: 0,
    appliedAtSeconds: 0,
  }));
  return {
    ...creature,
    id,
    initiative: undefined,
    initiativeRoll: undefined,
    initiativeTieBreaker: null,
    notes,
    conditions,
  };
}

export function isCreatureStable(creature: {
  alive: boolean;
  healthPoints?: number | null;
  conditions: { text: string }[];
}) {
  const { alive, healthPoints, conditions } = creature;

  if (!alive || (healthPoints as number) > 0) {
    return false;
  }

  const isUnconscious =
    conditions.findIndex(({ text }) => text === conditionsData.Unconscious.text) > -1;

  return healthPoints === 0 || isUnconscious;
}

export function addTotalSpellSlots(
  state: Battle,
  creatureId: number,
  level: string,
  slots: number,
): Battle {
  if (!isSpellLevel(level)) return state;
  const max = maxSpellSlots[level];
  if (max === undefined || slots < 0 || slots > max) return state;

  const creature = findCreature(state.creatures, creatureId);
  const { totalSpellSlots, usedSpellSlots } = creature;
  if (
    slots < 1 &&
    levelHasSlotSpells(creature.spellsAndAbilities, SPELL_LEVELS.indexOf(level) + 1)
  ) {
    return state;
  }

  const newTotalSpellSlots = {
    ...totalSpellSlots,
    [level]: slots,
  };

  const usedSlots = usedSpellSlots?.[level];
  const totalBelowUsed = slots < (usedSlots as number);

  const newUsedSpellSlots = totalBelowUsed
    ? {
        ...usedSpellSlots,
        [level]: slots,
      }
    : usedSpellSlots;

  const update = { totalSpellSlots: newTotalSpellSlots, usedSpellSlots: newUsedSpellSlots };

  const ariaAnnouncement = `${creature.name} has ${slots} ${level} level spell slots`;
  return updateCreature(state, creatureId, update, ariaAnnouncement);
}

export function addUsedSpellSlots(
  state: Battle,
  creatureId: number,
  level: string,
  slots: number,
): Battle {
  if (!isSpellLevel(level)) return state;
  const max = maxSpellSlots[level];
  if (max === undefined || slots < 0 || slots > max) return state;

  const creature = findCreature(state.creatures, creatureId);
  const { usedSpellSlots, totalSpellSlots } = creature;

  const total = totalSpellSlots?.[level];
  if (slots > (total as number)) return state;

  const newUsedSpellSlots = {
    ...usedSpellSlots,
    [level]: slots,
  };

  const update = { usedSpellSlots: newUsedSpellSlots };

  const ariaAnnouncement = `${creature.name} has used ${slots} ${level} level spell slots`;
  return updateCreature(state, creatureId, update, ariaAnnouncement);
}
