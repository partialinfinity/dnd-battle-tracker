// A Creature's one list of spells and abilities, and the Limited Uses in it
// (#164). Every spell has an id, never given twice, and is found by it: on its
// own entry for one cast at will or from slots, inside its Limited Use for one
// that has limited uses. The checks here are the same for the Dungeon Master's
// buttons and a Controller's intents (ADR 0004).

import {
  MAX_DESCRIPTION_LENGTH,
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
  AbilityDraft,
  SpellChange,
} from '../domain/types';
import { textWithin } from '../util/text';
import { findCreature, updateCreature } from './creatureUpdates';

export const isUses = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

/** Ids from where the Creature's count stands: none is given twice. */
export function idCounter(start: number) {
  let count = start;
  return {
    next: () => {
      count += 1;
      return count - 1;
    },
    count: () => count,
  };
}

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

/**
 * What was typed about a spell, trimmed: null when blank or absent, and
 * undefined when it can't be kept (not text, or over 1,000 characters).
 */
export function checkedDescription(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return undefined;
  if (value.trim() === '') return null;
  return textWithin(value, MAX_DESCRIPTION_LENGTH) ?? undefined;
}

/** Uses a Reaction, as it may be sent: true, false, or not at all. */
const isReactionFlag = (value: unknown): value is boolean | undefined =>
  value === undefined || typeof value === 'boolean';

/** Uses a Reaction, to spread onto a spell or an ability: nothing when it isn't set. */
export const reactionFlag = (reaction: boolean | undefined) =>
  reaction === undefined ? {} : { reaction };

/** The flag, or none, on a spell or an ability. */
function withReaction<T extends { reaction?: boolean }>(item: T, reaction: boolean | undefined): T {
  const { reaction: _none, ...plain } = item;
  return { ...plain, ...reactionFlag(reaction) } as T;
}

function withoutDescription<T extends { description?: string | null }>(item: T) {
  const { description: _none, ...plain } = item;
  return plain;
}

/** A spell with this description, or none. */
function withDescription(spell: Spell, description: string | null): Spell {
  if (description) return { ...spell, description };
  const { description: _none, ...plain } = spell;
  return plain;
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
export const nameKey = (name: string) => name.replace(/\s/g, '').toLowerCase();

/** The spells used one way, by name: a spell is used each way at most once. */
export function namesUsedAs(
  entries: SpellOrAbility[],
  usedAs: SpellOrAbility['usedAs'],
  exceptSpellId?: number,
) {
  return new Set(
    entries.flatMap((entry) => {
      if (entry.usedAs !== usedAs) return [];
      const spells = entry.usedAs === 'limitedUse' ? spellsOf(entry) : [entry];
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

/** A Limited Use with no spells: an ability ("Breath Weapon"), removed as a whole. */
export const isAbility = (entry: SpellOrAbility): boolean =>
  entry.usedAs === 'limitedUse' && entry.spells.length === 0;

/**
 * What a Limited Use's pills stand for: its spells, or for an ability the
 * ability itself, under the entry's own id. Ids are never given twice on a
 * Creature, so a spell's id and an ability's never meet.
 */
export function spellsOf(entry: LimitedUse): Spell[] {
  if (entry.spells.length > 0) return entry.spells;
  const { id, name, description, srdMonster, reaction } = entry;
  return [
    {
      id,
      name,
      ...(description ? { description } : {}),
      ...(srdMonster ? { srdMonster } : {}),
      ...reactionFlag(reaction),
    },
  ];
}

/** Whether using it takes a Reaction: the spell's own flag, else its Limited Use's (#224). */
export function usesReaction(entry: SpellOrAbility, spell: Spell): boolean {
  if (entry.usedAs === 'legendaryAction') return false;
  return spell.reaction ?? entry.reaction ?? false;
}

/** A spell or an ability, wherever it is: its own entry, or one of a Limited Use's spells. */
export type Located = { index: number; entry: SpellOrAbility; spell: Spell; shared: boolean };

/** One of the Creature's spells, or one of its abilities, by its id. */
export function locateSpell(entries: SpellOrAbility[], spellId: number): Located | null {
  for (const [index, entry] of entries.entries()) {
    if ((entry.usedAs === 'atWill' || entry.usedAs === 'slots') && entry.id === spellId) {
      const { usedAs, ...spell } = entry;
      return { index, entry, spell, shared: false };
    }
    if (entry.usedAs === 'legendaryAction' && entry.id === spellId) {
      // A Legendary Action that is a spell keeps the spell's link and level.
      const { id, name, description, srdMonster, spell: linked } = entry;
      const spell: Spell = {
        id,
        name,
        ...(description ? { description } : {}),
        ...(srdMonster ? { srdMonster } : {}),
        ...(linked ?? {}),
      };
      return { index, entry, spell, shared: false };
    }
    if (entry.usedAs === 'limitedUse') {
      const spell = spellsOf(entry).find(({ id }) => id === spellId);
      if (spell) return { index, entry, spell, shared: entry.spells.length > 1 };
    }
  }
  return null;
}

function withLevel(spell: Spell, level: number | null): Spell {
  if (level !== null) return { ...spell, level };
  const { level: _none, ...unlevelled } = spell;
  return unlevelled;
}

/** Whether a spell is used the way it already is: its way, level, limit and count. */
function sameUse({ entry, spell }: Located, use: CheckedUse) {
  if (entry.usedAs !== use.usedAs || (spell.level ?? null) !== use.level) return false;
  if (entry.usedAs !== 'limitedUse' || use.usedAs !== 'limitedUse') return true;
  const from = (limit: Limit) => (limit.type === 'recharge' ? limit.from : null);
  return (
    entry.limit.type === use.limit.type &&
    from(entry.limit) === from(use.limit) &&
    entry.total === use.total
  );
}

/** A level its slot spells are cast from keeps a slot. */
export function levelHasSlotSpells(entries: SpellOrAbility[] | undefined, level: number) {
  return (entries ?? []).some((entry) => entry.usedAs === 'slots' && entry.level === level);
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
  const description = checkedDescription(draft?.description);
  const reaction: unknown = draft?.reaction;
  if (!creature || !name || !use || !linked || description === undefined) return state;
  if (!isReactionFlag(reaction)) return state;
  const entries = creature.spellsAndAbilities ?? [];
  if (spellAndAbilityCount(entries) >= MAX_SPELLS_AND_ABILITIES) return state;
  if (namesUsedAs(entries, use.usedAs).has(nameKey(name))) return state;

  const ids = idCounter(creature.entryIdCount ?? 0);
  const spell = withDescription(
    {
      id: ids.next(),
      name,
      ...(srdSpell ? { srdSpell } : {}),
      ...reactionFlag(reaction),
    },
    description,
  );
  const entry = entryFor(spell, use, ids.next);
  return updateCreature(
    state,
    creatureId,
    {
      spellsAndAbilities: [...entries, entry],
      entryIdCount: ids.count(),
      totalSpellSlots: slotsFor(creature.totalSpellSlots, use),
    },
    `added spell ${name} to ${creature.name}`,
  );
}

/**
 * Adds an ability that isn't a spell, as a Limited Use with no spells: from
 * the SRD monster it is linked to, or homebrew. Nothing changes if the
 * Creature has a Limited Use or Limited spell of that name already.
 */
export function addAbility(state: Battle, creatureId: number, draft: AbilityDraft): Battle {
  const creature = findCreature(state, creatureId);
  const name = textWithin(draft?.name, MAX_SPELL_NAME_LENGTH);
  const use = checkedUse({ usedAs: 'limitedUse', limit: draft?.limit, total: draft?.total });
  const description = checkedDescription(draft?.description);
  const { srdMonster = null } = draft ?? {};
  const linked = srdMonster === null || textWithin(srdMonster, MAX_SPELL_NAME_LENGTH);
  const reaction: unknown = draft?.reaction;
  if (!creature || !name || use?.usedAs !== 'limitedUse' || description === undefined || !linked) {
    return state;
  }
  if (!isReactionFlag(reaction)) return state;
  const entries = creature.spellsAndAbilities ?? [];
  if (spellAndAbilityCount(entries) >= MAX_SPELLS_AND_ABILITIES) return state;
  if (namesUsedAs(entries, 'limitedUse').has(nameKey(name))) return state;

  const ids = idCounter(creature.entryIdCount ?? 0);
  const ability: LimitedUse = {
    id: ids.next(),
    name,
    usedAs: 'limitedUse',
    limit: use.limit,
    total: use.total,
    used: 0,
    spells: [],
    ...(description ? { description } : {}),
    ...(srdMonster ? { srdMonster } : {}),
    ...reactionFlag(reaction),
  };
  return updateCreature(
    state,
    creatureId,
    { spellsAndAbilities: [...entries, ability], entryIdCount: ids.count() },
    `added ability ${name} to ${creature.name}`,
  );
}

/**
 * Changes a spell in its place: its level, what is typed about it, and for a
 * Limited Use its limit and count, keeping no more spent than there are. It
 * stays in its row: a change to another way of use is refused. A description
 * not sent is kept; a blank one is taken away.
 */
export function changeSpell(
  state: Battle,
  creatureId: number,
  spellId: number,
  change: SpellChange,
): Battle {
  const creature = findCreature(state, creatureId);
  const use = checkedUse(change);
  const entries = creature?.spellsAndAbilities ?? [];
  const located = locateSpell(entries, spellId);
  if (!creature || !use || !located) return state;
  const { index, entry, spell } = located;
  const description =
    change.description === undefined
      ? (spell.description ?? null)
      : checkedDescription(change.description);
  const sent: unknown = change.reaction;
  if (entry.usedAs !== use.usedAs || description === undefined) return state;
  if (!isReactionFlag(sent)) return state;
  // An ability isn't a spell, so it has no level.
  if (isAbility(entry) && use.level !== null) return state;
  const reaction = sent ?? spell.reaction;
  if (
    sameUse(located, use) &&
    description === (spell.description ?? null) &&
    reaction === spell.reaction
  ) {
    return state;
  }

  const changedSpell = (s: Spell) =>
    withReaction(withDescription(withLevel(s, use.level), description), reaction);
  const changed: SpellOrAbility =
    use.usedAs === 'limitedUse' && entry.usedAs === 'limitedUse' && isAbility(entry)
      ? {
          ...withReaction(withoutDescription(entry), reaction),
          ...(description ? { description } : {}),
          limit: use.limit,
          total: use.total,
          used: Math.min(entry.used, use.total),
        }
      : use.usedAs === 'limitedUse' && entry.usedAs === 'limitedUse'
        ? {
            ...entry,
            limit: use.limit,
            total: use.total,
            used: Math.min(entry.used, use.total),
            spells: entry.spells.map((s) => (s.id === spellId ? changedSpell(s) : s)),
          }
        : ({ ...changedSpell(entry as Spell), usedAs: entry.usedAs } as SpellOrAbility);
  return updateCreature(
    state,
    creatureId,
    {
      spellsAndAbilities: entries.map((e, i) => (i === index ? changed : e)),
      totalSpellSlots: slotsFor(creature.totalSpellSlots, use),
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
  // The Legendary Action pool exists only while the Creature has a Legendary Action.
  const pool = creature.legendaryActions;
  const lastLegendary =
    entry.usedAs === 'legendaryAction' &&
    !spellsAndAbilities.some(({ usedAs }) => usedAs === 'legendaryAction');
  const removal: Removal = {
    creatureId,
    spellId,
    index,
    entry,
    ...(lastLegendary && pool ? { legendaryActions: pool } : {}),
  };
  return {
    ...updateCreature(
      state,
      creatureId,
      { spellsAndAbilities, ...(lastLegendary ? { legendaryActions: null } : {}) },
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
  const restored = entry.usedAs === 'limitedUse' ? spellsOf(entry) : [entry];
  const clash = restored.some(({ name }) => namesUsedAs(others, entry.usedAs).has(nameKey(name)));
  if (clash) return state;

  // A spell that shared uses goes back among the rest, which keep their uses
  // since: only the name and the order of its spells are the removed entry's.
  const current = entries.findIndex(({ id }) => id === entry.id);
  const rejoin = (now: SpellOrAbility): SpellOrAbility => {
    if (now.usedAs !== 'limitedUse' || entry.usedAs !== 'limitedUse') return entry;
    const kept = new Map(now.spells.map((s) => [s.id, s]));
    return { ...now, name: entry.name, spells: entry.spells.map((s) => kept.get(s.id) ?? s) };
  };
  const spellsAndAbilities =
    current >= 0
      ? entries.map((e, i) => (i === current ? rejoin(e) : e))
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
        ...(removal.legendaryActions && !creature.legendaryActions
          ? { legendaryActions: removal.legendaryActions }
          : {}),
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
  const updated = updateCreature(
    state,
    creatureId,
    {
      spellsAndAbilities: entries.map((entry) =>
        entry === limited ? { ...limited, used } : entry,
      ),
    },
    `${creature.name} has used ${used} ${limited.name}`,
  );
  // A Recharge restored by hand has answered its prompt: spending it again
  // this turn doesn't bring the prompt back.
  if (used > 0 || !state.rechargePrompts) return updated;
  const rechargePrompts = state.rechargePrompts.filter(
    (prompt) => prompt.creatureId !== creatureId || prompt.limitedUseId !== limitedUseId,
  );
  return { ...updated, rechargePrompts };
}
