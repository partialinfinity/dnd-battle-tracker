import { MAX_LIMITED_USES } from '../domain/spellcasting';
import { armorClassFrom } from '../domain/armorClass';
import { uncountedUse } from './SpellsAndAbilitiesManager';
import type { SpellOrAbility, SpellSlots } from '../domain/types';

/**
 * The shape of a saved Battle. Raise it only when a change to Battle means an
 * older save can no longer be loaded; a save with a different number is
 * refused, unless it is one this build converts as it loads. It started at 5,
 * the major version of every save written while the battle tracker's version
 * was semver 5.x, so those saves keep loading. 6 holds one list of spells and
 * abilities on each Creature (#164).
 */
export const SAVE_FORMAT_VERSION = 6;

/**
 * The save format of a loaded Battle: its saveFormatVersion, or for a save
 * from before that field, its battleTrackerVersion's major version.
 */
export function loadedSaveFormat(loaded: Record<string, unknown>): number | undefined {
  const { saveFormatVersion, battleTrackerVersion } = loaded;
  if (typeof saveFormatVersion === 'number') return saveFormatVersion;
  if (typeof battleTrackerVersion !== 'string') return undefined;
  const major = Number(battleTrackerVersion.split('.')[0]);
  return Number.isInteger(major) ? major : undefined;
}

/** A spell as save format 5 kept it, by a key made from its name. */
type Version5Spell = { label: string; total?: number; used?: number };

type Version5Creature = Record<string, unknown> & {
  totalSpellSlots?: SpellSlots | null;
  spells?: Record<string, Version5Spell>;
  // Renamed in format 5 itself (#108): files from before name them so.
  shared?: boolean;
  hitPointsShared?: boolean;
};

const count = (value: unknown) =>
  Number.isSafeInteger(value) && (value as number) > 0 ? (value as number) : 0;

// A spell with a per-day count becomes a per-day Limited Use. One without is
// cast from spell slots if the Creature has any, and at will if it has none.
// None is linked to the SRD. A Creature shown to Players, and its hit points,
// may still go by their old names.
function convertCreature({ spells, shared, hitPointsShared, ...creature }: Version5Creature) {
  const usedAs = uncountedUse(creature);
  let entryIdCount = 0;
  const nextId = () => {
    entryIdCount += 1;
    return entryIdCount - 1;
  };
  const spellsAndAbilities = Object.values(spells ?? {}).map(
    ({ label, total, used }): SpellOrAbility => {
      const perDay = Math.min(count(total), MAX_LIMITED_USES);
      if (perDay === 0) return { id: nextId(), name: label, usedAs };
      const spell = { id: nextId(), name: label };
      return {
        id: nextId(),
        name: label,
        usedAs: 'limitedUse',
        limit: { type: 'perDay' },
        total: perDay,
        used: Math.min(count(used), perDay),
        spells: [spell],
      };
    },
  );
  return {
    ...creature,
    shownToPlayers: creature.shownToPlayers ?? shared ?? true,
    hitPointsShownToPlayers: creature.hitPointsShownToPlayers ?? hitPointsShared ?? false,
    spellsAndAbilities,
    entryIdCount,
  };
}

// Until #283 the create creature form kept a typed Armor Class as text, in
// saves of both formats. Text becomes the number it holds, or none.
function withNumberArmorClass<T>(creature: T): T {
  if (typeof creature !== 'object' || creature === null) return creature;
  const { armorClass } = creature as { armorClass?: unknown };
  if (typeof armorClass !== 'string') return creature;
  return { ...creature, armorClass: armorClassFrom(armorClass) };
}

/**
 * A loaded Battle in this build's save format, converted from an older one
 * where it can be; undefined if it can't.
 */
export function toCurrentSaveFormat(
  loaded: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const format = loadedSaveFormat(loaded);
  if (format === SAVE_FORMAT_VERSION) {
    // Anything but a list is left for the Battle schema to refuse.
    if (!Array.isArray(loaded.creatures)) return loaded;
    return { ...loaded, creatures: loaded.creatures.map(withNumberArmorClass) };
  }
  if (format !== 5) return undefined;
  const creatures = Array.isArray(loaded.creatures) ? loaded.creatures : [];
  return {
    ...loaded,
    creatures: creatures.map(withNumberArmorClass).map(convertCreature),
    saveFormatVersion: SAVE_FORMAT_VERSION,
  };
}
