import getSecondsElapsed from './TimeManager';
import { addCondition, removeCondition } from './ConditionsManager';
import { monsterUrlFrom5eApiIndex } from '../client/dndBeyond';
import { isSpellLevel, maxSpellSlots } from '../domain/spellcasting';
import conditionsData from '../domain/conditions';
import Creatures from '../domain/creatures';
import type DomainCreature from '../domain/creature';
import type { MonsterStats } from '../client/dnd5eapi';
import type { Battle, Creature, DiceRoll, Note, Spells, SpellSlots } from '../domain/types';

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
  return state.ariaAnnouncements.concat(ariaAnnouncement);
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
  const ariaAnnouncements = state.ariaAnnouncements.concat(ariaAnnouncement);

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
/** The longest name a Creature can be given. */
export const MAX_CREATURE_NAME_LENGTH = 100;

/** The longest name a spell can be given. */
export const MAX_SPELL_NAME_LENGTH = 100;

/** The longest note. */
export const MAX_NOTE_LENGTH = 1000;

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

function getTotalSpellSlots(stats: MonsterStats | null | undefined): SpellSlots | null {
  const abilities = stats?.special_abilities;
  const spellcastingAbility = Array.isArray(abilities)
    ? abilities.find((_) => _.spellcasting)
    : undefined;
  const srdSlots = spellcastingAbility?.spellcasting?.slots;

  if (!srdSlots) return null;

  return Object.keys(maxSpellSlots).reduce<SpellSlots>((totalSlots, level, i) => {
    const slots = Object.values(srdSlots)[i] || 0;
    return {
      ...totalSlots,
      [level]: slots,
    };
  }, {});
}

function getTotalSpells(stats: MonsterStats | null | undefined): Spells {
  const abilities = stats?.special_abilities;
  const spellcastingAbility = Array.isArray(abilities)
    ? abilities.find((_) => _.spellcasting)
    : undefined;
  const srdSpells = spellcastingAbility?.spellcasting?.spells;

  if (!srdSpells) return {};

  return srdSpells.reduce<Spells>((spells, spell) => {
    const { name, usage } = spell;
    if (usage?.type !== 'per day') return spells;

    const { times } = usage;
    const key = name.toLowerCase().replace(/\s/g, '');
    return {
      ...spells,
      [key]: {
        label: name,
        total: times,
      },
    };
  }, {});
}

// A monster's initiative modifier is its Dexterity modifier.
function initiativeModifierFrom(stats: MonsterStats | null | undefined) {
  if (stats?.dexterity === undefined) return null;
  return Math.floor((stats.dexterity - 10) / 2);
}

export function createCreature(
  creatureId: number,
  { name, alias, number, initiative, healthPoints, armorClass, stats }: CreatureStats,
): Creature {
  const numbered = (text: string) => (number ? `${text} #${number}` : text);
  const groupedName = numbered(name);
  const trimmedAlias = alias?.trim();
  const index = stats?.index;
  const statBlock = index ? monsterUrlFrom5eApiIndex(index) : null;
  const hp = healthPoints === null || healthPoints > 0 ? healthPoints : 1;

  return {
    name: groupedName,
    alias: trimmedAlias ? numbered(trimmedAlias) : null,
    // The form only creates a Creature from a valid roll.
    initiative: initiative.result as number | null,
    initiativeRoll: initiative,
    initiativeTieBreaker: null,
    initiativeModifier: initiativeModifierFrom(stats),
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
    totalSpellSlots: getTotalSpellSlots(stats),
    usedSpellSlots: null,
    spells: getTotalSpells(stats),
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
  if (!existingNote) return state;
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

export function addSpell(state: Battle, creatureId: number, spell: string): Battle {
  const creature = findCreature(state.creatures, creatureId);
  const { spells } = creature;
  const key = spell.replace(/\s/g, '').toLowerCase();

  if (spells?.[key]) return state;

  const newSpells = {
    ...spells,
    [key]: {
      label: spell,
    },
  };

  const update = { spells: newSpells };

  const ariaAnnouncement = `added spell ${spell} to ${creature.name}`;
  return updateCreature(state, creatureId, update, ariaAnnouncement);
}

export function addSpellTotalUses(
  state: Battle,
  creatureId: number,
  spellKey: string,
  uses: number,
): Battle {
  if (uses < 0 || uses > 5) return state;

  const creature = findCreature(state.creatures, creatureId);
  const { spells } = creature;
  const oldSpell = spells?.[spellKey];

  if (!oldSpell) return state;

  const { used } = oldSpell;

  const newUsed = uses < (used as number) ? uses : used;

  const newSpells = {
    ...spells,
    [spellKey]: {
      ...oldSpell,
      used: newUsed,
      total: uses,
    },
  };

  const update = { spells: newSpells };

  const ariaAnnouncement = `${creature.name} has ${uses} uses of ${oldSpell.label}`;
  return updateCreature(state, creatureId, update, ariaAnnouncement);
}

export function addSpellUses(
  state: Battle,
  creatureId: number,
  spellKey: string,
  uses: number,
): Battle {
  if (uses < 0 || uses > 5) return state;
  const creature = findCreature(state.creatures, creatureId);
  const { spells } = creature;
  const oldSpell = spells?.[spellKey];

  if (!oldSpell) return state;

  const { total } = oldSpell;
  if (uses > (total as number)) return state;

  const newSpells = {
    ...spells,
    [spellKey]: {
      ...oldSpell,
      used: uses,
    },
  };

  const update = { spells: newSpells };

  const ariaAnnouncement = `${creature.name} has used ${uses} ${oldSpell.label}`;
  return updateCreature(state, creatureId, update, ariaAnnouncement);
}
