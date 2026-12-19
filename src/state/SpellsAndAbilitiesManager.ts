// A Creature's one list of spells and abilities, and the Limited Uses in it
// (#164). Entries are found by their id, which is never given twice.

import { MAX_LIMITED_USES, MAX_SPELLS_AND_ABILITIES } from '../domain/spellcasting';
import type { Battle, Creature, LimitedUse, Spell, SpellOrAbility } from '../domain/types';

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

const isUses = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;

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

/** How a spell with nothing to count is cast: from slots if the Creature has any, else at will. */
export function uncountedUse({
  totalSpellSlots,
}: Pick<Creature, 'totalSpellSlots'>): 'slots' | 'atWill' {
  const hasSlots = Object.values(totalSpellSlots ?? {}).some((slots) => slots > 0);
  return hasSlots ? 'slots' : 'atWill';
}

const uncounted = (creature: Creature, spell: Spell): SpellOrAbility => ({
  ...spell,
  usedAs: uncountedUse(creature),
});

/**
 * The spells the Spellcasting menu lists, each with its uses per day: those
 * cast at will or from slots (none), and per-day Limited Uses.
 */
export function spellcastingMenuSpells(entries: SpellOrAbility[]) {
  return entries.flatMap((entry) => {
    if (entry.usedAs === 'atWill' || entry.usedAs === 'slots') {
      return [{ id: entry.id, name: entry.name, total: 0, shared: false }];
    }
    if (entry.usedAs !== 'limitedUse' || entry.limit.type !== 'perDay') return [];
    // One spell is found by its own id, so its menu row stays put as it gains uses.
    const id = entry.spells.length === 1 ? entry.spells[0].id : entry.id;
    return [{ id, name: entry.name, total: entry.total, shared: entry.spells.length !== 1 }];
  });
}

/**
 * Adds a spell by name, as the Spellcasting menu does: cast from spell slots
 * if the Creature has any, and at will if not. Nothing changes if it has a
 * spell of that name in the menu already, or 50 spells and abilities.
 */
export function addSpell(state: Battle, creatureId: number, name: string): Battle {
  const creature = findCreature(state, creatureId);
  const trimmed = name.trim();
  if (!creature || !trimmed) return state;
  const entries = creature.spellsAndAbilities ?? [];
  if (spellAndAbilityCount(entries) >= MAX_SPELLS_AND_ABILITIES) return state;
  if (spellcastingMenuSpells(entries).some((spell) => nameKey(spell.name) === nameKey(trimmed))) {
    return state;
  }

  const id = creature.entryIdCount ?? 0;
  const spell = uncounted(creature, { id, name: trimmed });
  return updateCreature(
    state,
    creatureId,
    { spellsAndAbilities: [...entries, spell], entryIdCount: id + 1 },
    `added spell ${trimmed} to ${creature.name}`,
  );
}

/**
 * Sets a spell's uses per day, as the Spellcasting menu's stepper does, by the
 * id it lists. A spell without them becomes a per-day Limited Use; one set to
 * none goes back to being cast from slots or at will. Spells that share their
 * uses keep at least 1.
 */
export function setUsesPerDay(
  state: Battle,
  creatureId: number,
  spellId: number,
  uses: number,
): Battle {
  const creature = findCreature(state, creatureId);
  if (!creature || !isUses(uses, 0, MAX_LIMITED_USES)) return state;
  const entries = creature.spellsAndAbilities ?? [];
  const listed = spellcastingMenuSpells(entries).find(({ id }) => id === spellId);
  if (!listed || listed.total === uses || (listed.shared && uses === 0)) return state;

  let { entryIdCount = 0 } = creature;
  const replace = (entry: SpellOrAbility): SpellOrAbility => {
    if (entry.usedAs === 'atWill' || entry.usedAs === 'slots') {
      const { usedAs, ...spell } = entry;
      entryIdCount += 1;
      return {
        id: entryIdCount - 1,
        name: entry.name,
        usedAs: 'limitedUse',
        limit: { type: 'perDay' },
        total: uses,
        used: 0,
        spells: [spell],
      };
    }
    const limited = entry as LimitedUse;
    if (uses === 0) return uncounted(creature, limited.spells[0]);
    return { ...limited, total: uses, used: Math.min(limited.used, uses) };
  };
  const matches = (entry: SpellOrAbility) =>
    entry.id === spellId ||
    (entry.usedAs === 'limitedUse' && entry.spells.length === 1 && entry.spells[0].id === spellId);
  return updateCreature(
    state,
    creatureId,
    {
      spellsAndAbilities: entries.map((entry) => (matches(entry) ? replace(entry) : entry)),
      entryIdCount,
    },
    `${creature.name} has ${uses} uses of ${listed.name}`,
  );
}

/** Sets how many of a Limited Use's uses are spent, as its pips on the card do. */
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
