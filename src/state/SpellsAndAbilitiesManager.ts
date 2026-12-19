// A Creature's one list of spells and abilities, and the Limited Uses in it
// (#164). Every spell has an id, never given twice, and is found by it: on its
// own entry for one cast at will or from slots, inside its Limited Use for one
// that has limited uses. The checks here are the same for the Dungeon Master's
// buttons and a Controller's intents (ADR 0004).

import {
  MAX_LIMITED_USES,
  MAX_SPELL_NAME_LENGTH,
  MAX_SPELLS_AND_ABILITIES,
  spellLevelKey,
} from '../domain/spellcasting';
import type {
  Battle,
  Creature,
  Limit,
  LimitedUse,
  Removal,
  Spell,
  SpellOrAbility,
  SpellSlots,
  SpellDraft,
  SpellUse,
} from '../domain/types';

const findCreature = (state: Battle, creatureId: number) =>
  state.creatures.find(({ id }) => id === creatureId);

function updateCreature(
  state: Battle,
  creatureId: number,
  update: Partial<Creature>,
  announcement: string,
): Battle {
  return {
    ...state,
    creatures: state.creatures.map((creature) =>
      creature.id === creatureId ? { ...creature, ...update } : creature,
    ),
    ariaAnnouncements: state.ariaAnnouncements.concat(announcement),
  };
}

const isUses = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

type CheckedUse =
  | { usedAs: 'atWill' | 'slots'; level: number | null }
  | { usedAs: 'limitedUse'; level: number | null; limit: Limit; total: number };

function checkedLimit(limit: unknown): Limit | null {
  const { type, from } = (limit ?? {}) as Record<string, unknown>;
  if (type === 'perDay' || type === 'perRest') return { type };
  if (type === 'recharge' && isUses(from, 2, 6)) return { type, from };
  return null;
}

/**
 * A use as it may be stored, or null: a level of 0 (cantrip) to 9th or none,
 * never a cantrip from slots, and 1 to 9 Limited Uses. A Recharge has one.
 */
function checkedUse(use: unknown): CheckedUse | null {
  const { usedAs, level = null, limit, total } = (use ?? {}) as Record<string, unknown>;
  if (level !== null && !isUses(level, 0, 9)) return null;
  if (usedAs === 'atWill') return { usedAs, level };
  if (usedAs === 'slots') return level === 0 ? null : { usedAs, level };
  if (usedAs !== 'limitedUse') return null;
  const checked = checkedLimit(limit);
  if (!checked || !isUses(total, 1, MAX_LIMITED_USES)) return null;
  return { usedAs, level, limit: checked, total: checked.type === 'recharge' ? 1 : total };
}

/** Its spells and abilities: one each, and one for each spell that shares its uses. */
export function spellAndAbilityCount(entries: SpellOrAbility[]) {
  return entries.reduce(
    (total, entry) =>
      total + (entry.usedAs === 'limitedUse' ? Math.max(entry.spells.length, 1) : 1),
    0,
  );
}

/** How a spell is matched against one the Creature has: case and spaces ignored. */
const nameKey = (name: string) => name.replace(/\s/g, '').toLowerCase();

/** The spells used one way, by name: a spell is used each way at most once. */
function namesUsedAs(entries: SpellOrAbility[], usedAs: string, exceptSpellId?: number) {
  return new Set(
    entries.flatMap((entry) => {
      if (entry.usedAs !== usedAs) return [];
      const spells = entry.usedAs === 'limitedUse' ? entry.spells : [entry];
      return spells.filter(({ id }) => id !== exceptSpellId).map(({ name }) => nameKey(name));
    }),
  );
}

/** How a spell with nothing to count is cast: from slots if the Creature has any, else at will. */
export function uncountedUse({
  totalSpellSlots,
}: Pick<Creature, 'totalSpellSlots'>): 'slots' | 'atWill' {
  const hasSlots = Object.values(totalSpellSlots ?? {}).some((slots) => slots > 0);
  return hasSlots ? 'slots' : 'atWill';
}

/** A spell, wherever it is: its own entry, or one of a Limited Use's spells. */
type Located = { index: number; entry: SpellOrAbility; spell: Spell; shared: boolean };

/** One of the Creature's spells, by its id. */
export function locateSpell(entries: SpellOrAbility[], spellId: number): Located | null {
  for (const [index, entry] of entries.entries()) {
    if ((entry.usedAs === 'atWill' || entry.usedAs === 'slots') && entry.id === spellId) {
      const { usedAs, ...spell } = entry;
      return { index, entry, spell, shared: false };
    }
    if (entry.usedAs === 'limitedUse') {
      const spell = entry.spells.find(({ id }) => id === spellId);
      if (spell) return { index, entry, spell, shared: entry.spells.length > 1 };
    }
  }
  return null;
}

function withLevel({ level: _old, ...spell }: Spell, level: number | null): Spell {
  return level === null ? spell : { ...spell, level };
}

/** A level gets a slot when a spell is cast from it and it has none. */
function slotsFor(totalSpellSlots: SpellSlots | null | undefined, use: CheckedUse) {
  if (use.usedAs !== 'slots' || !use.level) return totalSpellSlots;
  const level = spellLevelKey(use.level);
  if ((totalSpellSlots?.[level] ?? 0) > 0) return totalSpellSlots;
  return { ...totalSpellSlots, [level]: 1 };
}

function entryFor(spell: Spell, use: CheckedUse, nextId: () => number): SpellOrAbility {
  const levelled = withLevel(spell, use.level);
  if (use.usedAs !== 'limitedUse') return { ...levelled, usedAs: use.usedAs };
  const { limit, total } = use;
  return {
    id: nextId(),
    name: spell.name,
    usedAs: 'limitedUse',
    limit,
    total,
    used: 0,
    spells: [levelled],
  };
}

/** The same data, whatever order its keys are in. */
const sorted = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sorted);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, inner]) => [key, sorted(inner)]),
  );
};
const sameJson = (a: unknown, b: unknown) =>
  JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

const textWithin = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
};

/**
 * Adds a spell, used the way its row says. Nothing changes if the Creature
 * has a spell of that name used that way already, or 50 spells and abilities.
 */
export function addSpell(state: Battle, creatureId: number, draft: SpellDraft): Battle {
  const creature = findCreature(state, creatureId);
  const name = textWithin(draft?.name, MAX_SPELL_NAME_LENGTH);
  const use = checkedUse(draft);
  const { srdSpell = null } = draft ?? {};
  const linked = srdSpell === null || textWithin(srdSpell, MAX_SPELL_NAME_LENGTH);
  if (!creature || !name || !use || !linked) return state;
  const entries = creature.spellsAndAbilities ?? [];
  if (spellAndAbilityCount(entries) >= MAX_SPELLS_AND_ABILITIES) return state;
  if (namesUsedAs(entries, use.usedAs).has(nameKey(name))) return state;

  let entryIdCount = creature.entryIdCount ?? 0;
  const nextId = () => {
    entryIdCount += 1;
    return entryIdCount - 1;
  };
  const spell: Spell = { id: nextId(), name, ...(srdSpell ? { srdSpell } : {}) };
  const entry = entryFor(spell, use, nextId);
  return updateCreature(
    state,
    creatureId,
    {
      spellsAndAbilities: [...entries, entry],
      entryIdCount,
      totalSpellSlots: slotsFor(creature.totalSpellSlots, use),
    },
    `added spell ${name} to ${creature.name}`,
  );
}

/**
 * Changes how a spell is used, in its place: its level, and for a Limited Use
 * its limit and count, keeping no more spent than there are. One of several
 * spells that share their uses stays among them.
 */
export function changeSpell(
  state: Battle,
  creatureId: number,
  spellId: number,
  change: SpellUse,
): Battle {
  const creature = findCreature(state, creatureId);
  const use = checkedUse(change);
  const entries = creature?.spellsAndAbilities ?? [];
  const located = locateSpell(entries, spellId);
  if (!creature || !use || !located) return state;
  const { index, entry, spell, shared } = located;
  if (shared && use.usedAs !== 'limitedUse') return state;
  if (namesUsedAs(entries, use.usedAs, spellId).has(nameKey(spell.name))) return state;

  let entryIdCount = creature.entryIdCount ?? 0;
  const nextId = () => {
    entryIdCount += 1;
    return entryIdCount - 1;
  };
  const changed: SpellOrAbility =
    use.usedAs === 'limitedUse' && entry.usedAs === 'limitedUse'
      ? {
          ...entry,
          limit: use.limit,
          total: use.total,
          used: Math.min(entry.used, use.total),
          spells: entry.spells.map((s) => (s.id === spellId ? withLevel(s, use.level) : s)),
        }
      : entryFor(spell, use, nextId);
  const totalSpellSlots = slotsFor(creature.totalSpellSlots, use);
  if (sameJson(changed, entry) && totalSpellSlots === creature.totalSpellSlots) {
    return state;
  }
  return updateCreature(
    state,
    creatureId,
    {
      spellsAndAbilities: entries.map((e, i) => (i === index ? changed : e)),
      entryIdCount,
      totalSpellSlots,
    },
    `changed ${spell.name} on ${creature.name}`,
  );
}

/**
 * Removes a spell. One of several that share their uses leaves the rest, the
 * last of them under its own name; the last spell of a Limited Use takes it
 * with it. Until the turn moves, Undo puts back the entry as it was.
 */
export function removeSpell(state: Battle, creatureId: number, spellId: number): Battle {
  const creature = findCreature(state, creatureId);
  const entries = creature?.spellsAndAbilities ?? [];
  const located = locateSpell(entries, spellId);
  if (!creature || !located) return state;
  const { index, entry, spell, shared } = located;

  let spellsAndAbilities: SpellOrAbility[];
  if (shared) {
    const limited = entry as LimitedUse;
    const rest = limited.spells.filter(({ id }) => id !== spellId);
    const name = rest.length === 1 ? rest[0].name : limited.name;
    spellsAndAbilities = entries.map((e, i) =>
      i === index ? { ...limited, name, spells: rest } : e,
    );
  } else {
    spellsAndAbilities = entries.filter((_, i) => i !== index);
  }
  const removal: Removal = { creatureId, spellId, index, entry };
  return {
    ...updateCreature(
      state,
      creatureId,
      { spellsAndAbilities },
      `removed ${spell.name} from ${creature.name}`,
    ),
    removals: [...(state.removals ?? []), removal],
  };
}

/** Puts back a spell removed this turn, its entry whole and in its place. */
export function undoRemoval(state: Battle, creatureId: number, spellId: number): Battle {
  const creature = findCreature(state, creatureId);
  const removal = state.removals?.find((r) => r.creatureId === creatureId && r.spellId === spellId);
  if (!creature || !removal) return state;
  const entries = creature.spellsAndAbilities ?? [];
  const { entry, index } = removal;
  const others = entries.filter(({ id }) => id !== entry.id);
  if (spellAndAbilityCount(others) + spellAndAbilityCount([entry]) > MAX_SPELLS_AND_ABILITIES) {
    return state;
  }
  const restored = entry.usedAs === 'limitedUse' ? entry.spells : [entry];
  const clash = restored.some(({ name }) => namesUsedAs(others, entry.usedAs).has(nameKey(name)));
  if (clash) return state;

  const current = entries.findIndex(({ id }) => id === entry.id);
  const spellsAndAbilities =
    current >= 0
      ? entries.map((e, i) => (i === current ? entry : e))
      : [...entries.slice(0, index), entry, ...entries.slice(index)];
  const spell = restored.find(({ id }) => id === spellId) ?? entry;
  const use = checkedUse({ usedAs: entry.usedAs, level: 'level' in entry ? entry.level : null });
  return {
    ...updateCreature(
      state,
      creatureId,
      {
        spellsAndAbilities,
        totalSpellSlots: use ? slotsFor(creature.totalSpellSlots, use) : creature.totalSpellSlots,
      },
      `put ${spell.name} back on ${creature.name}`,
    ),
    removals: state.removals?.filter((r) => r !== removal),
  };
}

/** Removals last until the turn moves. */
export function forgetRemovals({ removals: _gone, ...battle }: Battle): Battle {
  return battle;
}

/** Sets how many of a Limited Use's uses are spent, as its diamonds on the card do. */
export function setLimitedUseUsed(
  state: Battle,
  creatureId: number,
  limitedUseId: number,
  used: number,
): Battle {
  const creature = findCreature(state, creatureId);
  const entries = creature?.spellsAndAbilities ?? [];
  const limited = entries.find(
    (entry): entry is LimitedUse => entry.id === limitedUseId && entry.usedAs === 'limitedUse',
  );
  if (!creature || !limited || used === limited.used || !isUses(used, 0, limited.total)) {
    return state;
  }
  return updateCreature(
    state,
    creatureId,
    {
      spellsAndAbilities: entries.map((entry) =>
        entry === limited ? { ...limited, used } : entry,
      ),
    },
    `${creature.name} has used ${used} ${limited.name}`,
  );
}
